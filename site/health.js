// Works out whether each app and server is healthy, degraded, offline or unknown.
// "Healthy" is only said when the app answers or passes its own health check. If all we can see is that it's switched on,
// the card says "Running" instead, and if we can't see even that, "Unknown".
const fs = require("fs"), net = require("net");
const STATES = ["healthy", "unknown", "degraded", "offline"], worst = (list) => list.reduce((a, s) => (STATES.indexOf(s) > STATES.indexOf(a) ? s : a), "healthy");

// answers: true = it replied, false = it didn't, null = couldn't be checked.
function judge(c, answers, listed = true) {
  if (c === undefined) return answers === true ? ["healthy", ""] : ["unknown", "Can't read Docker"]; // Docker itself couldn't be asked
  if (c === null) return listed ? ["offline", "Not installed"] : answers === true ? ["healthy", ""] : answers === false ? ["offline", "Not answering"] : ["unknown", "Can't be checked"];
  if (c.State === "restarting") return ["degraded", "Restarting"];
  if (c.State === "paused") return ["offline", "Paused"];
  if (c.State !== "running") return ["offline", "Stopped"];
  if (/\(unhealthy\)/.test(c.Status)) return ["degraded", "Failing its health check"];
  if (/health: starting/.test(c.Status)) return ["degraded", "Starting up"];
  if (answers === false) return ["degraded", "Running, but not answering"];
  return ["healthy", answers === true || /\(healthy\)/.test(c.Status) ? "" : "Running"];
}
// Reads app names, containers and links from Homepage's own services.yaml, so there is one list to keep.
function readServices(text) {
  const out = []; let a = null;
  for (const line of text.split("\n")) {
    const name = line.match(/^ {4}- (.+?):\s*$/), kv = line.match(/^ {8}(container|href|siteMonitor):\s*(\S.*?)\s*$/);
    if (name) out.push((a = { name: name[1].replace(/^["']|["']$/g, "") }));
    else if (/^- /.test(line)) a = null;
    else if (a && kv) a[kv[1]] = kv[2].replace(/^["']|["']$/g, "");
  }
  return out;
}
const TLS = /CERT|SSL|TLS|SIGNED|ALTNAME/i, NOWHERE = /ENOTFOUND|EAI_AGAIN/;
async function answers(url, swap = {}) {
  try {
    const u = new URL(url); if (u.hostname.endsWith(".ts.net")) return null; // Tailscale-only addresses can't be reached from inside Docker
    if (swap[u.hostname]) u.hostname = swap[u.hostname];
    const r = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(7000) }); r.body?.cancel().catch(() => {});
    return r.status < 500;
  } catch (e) { const code = e.cause?.code || e.code || ""; return TLS.test(code) ? true : NOWHERE.test(code) || e instanceof TypeError && !code ? null : false; } // a certificate complaint still means it answered
}
const port = (host, p) => new Promise((done) => { const s = net.connect({ host, port: p, timeout: 3000 }), end = (v) => { s.destroy(); done(v); }; s.on("connect", () => end(true)).on("timeout", () => end(false)).on("error", (e) => end(e.code === "ECONNREFUSED")); });

// A disconnected network folder can hang whoever looks at it, so never wait long or ask twice at once.
const looking = new Map();
function within(key, fn, ms = 4000) {
  if (!looking.has(key)) looking.set(key, fn().then((v) => v, () => null).finally(() => looking.delete(key)));
  return Promise.race([looking.get(key), new Promise((r) => setTimeout(() => r(undefined), ms).unref())]);
}
const disk = (path) => within("disk" + path, async () => { const s = await fs.promises.statfs(path); return { used: (s.blocks - s.bfree) * s.bsize, total: (s.blocks - s.bfree + s.bavail) * s.bsize }; });

function limits(s) {
  const notes = [];
  for (const d of s.disks) if (d.total && d.used / d.total >= 0.9) notes.push(`${d.name} disk is ${Math.round((100 * d.used) / d.total)}% full`);
  if (s.mem && s.mem.used / s.mem.total >= 0.95) notes.push("Memory is nearly full");
  if (s.temp >= 80) notes.push(`Running hot at ${Math.round(s.temp)}°C`);
  return notes;
}
let last = null;
const ticks = () => { const v = fs.readFileSync("/proc/stat", "utf8").split("\n")[0].trim().split(/\s+/).slice(1, 9).map(Number); return { idle: v[3] + v[4], all: v.reduce((a, b) => a + b, 0) }; };
async function mainServer(cfg) {
  if (!last) { last = ticks(); await new Promise((r) => setTimeout(r, 700)); }
  const now = ticks(), all = now.all - last.all, cpu = all > 0 ? 100 * (1 - (now.idle - last.idle) / all) : null; last = now;
  const m = Object.fromEntries([...fs.readFileSync("/proc/meminfo", "utf8").matchAll(/^(\w+):\s+(\d+)/gm)].map((x) => [x[1], x[2] * 1024]));
  const disks = (await Promise.all(Object.entries(cfg.disks || {}).map(async ([name, p]) => ({ name, ...(await disk(p)) }))));
  const s = { name: cfg.name, about: cfg.about, cpu, mem: { used: m.MemTotal - m.MemAvailable, total: m.MemTotal }, temp: null, uptime: +fs.readFileSync("/proc/uptime", "utf8").split(" ")[0], disks }, notes = limits(s);
  return { ...s, notes, state: notes.length ? "degraded" : "healthy" };
}
async function nasServer(cfg) {
  const base = { name: cfg.name, about: cfg.about, app: cfg.app, cpu: null, mem: null, temp: null, uptime: null, disks: [] };
  const get = async (p) => { const r = await fetch(cfg.netdata + p, { signal: AbortSignal.timeout(6000) }); if (!r.ok) throw new Error("answered " + r.status); return r.json(); };
  const row = async (chart) => { const d = await get(`/api/v1/data?chart=${encodeURIComponent(chart)}&after=-30&points=1&group=average&format=json`); if (!d.data?.[0]) throw new Error("no reading"); return Object.fromEntries(d.labels.map((l, i) => [l, d.data[0][i]])); };
  const quiet = (p) => p.catch(() => null), GB = 2 ** 30;
  const up = (await Promise.all([80, 445, 2049].map((p) => port(cfg.host, p)))).some(Boolean);
  if (!up) return { ...base, state: "offline", notes: ["Not answering on your network"] };
  const mounted = cfg.mounted ? await within("mounted", async () => { await fs.promises.access(cfg.mounted); return true; }) : true;
  const s = { ...base }, notes = [];
  if (cfg.netdata) {
    const [cpu, ram, upt, temp, alarms, ...disks] = await Promise.all([quiet(row("system.cpu")), quiet(row("system.ram")), quiet(row("system.uptime")), cfg.temperature ? quiet(row(cfg.temperature)) : null, quiet(get("/api/v1/alarms")), ...Object.values(cfg.disks || {}).map((c) => quiet(row(c)))]);
    if (cpu) s.cpu = Object.entries(cpu).reduce((a, [k, v]) => (k === "time" || k === "iowait" ? a : a + v), 0);
    if (ram) s.mem = { used: ram.used * 2 ** 20, total: (ram.used + ram.free + ram.cached + ram.buffers) * 2 ** 20 };
    s.uptime = upt?.uptime ?? null; s.temp = temp ? Object.entries(temp).find(([k]) => k !== "time")?.[1] ?? null : null;
    s.disks = Object.keys(cfg.disks || {}).map((name, i) => (disks[i] ? { name, used: disks[i].used * GB, total: (disks[i].used + disks[i].avail) * GB } : { name }));
    if (alarms?.alarms && Object.keys(alarms.alarms).some((k) => /reboot_status/.test(k))) s.tip = "Restart it when convenient to finish updates";
    if (!cpu && !ram) return { ...s, state: "unknown", notes: ["It's on, but its figures aren't available"] };
  }
  if (!mounted) notes.push("Its files aren't reaching the main server");
  notes.push(...limits(s));
  return { ...s, notes, state: notes.length ? "degraded" : "healthy" };
}
module.exports = { judge, readServices, answers, port, worst, mainServer, nasServer, limits };
