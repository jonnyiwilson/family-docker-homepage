// Reads the BT hub's own device list every 5 minutes (every 15 seconds while the live map is open)
// and serves /network.json and /live.json.
const http = require("http"), fs = require("fs"), path = require("path");
const { DatabaseSync } = require("node:sqlite");
const HUB = "http://" + process.env.HUB, DAY = 86400, HOSTS = (process.env.DASHBOARD_HOSTS || "").split(",").map((h) => "http://" + h);
const db = new DatabaseSync("/data/usage.db");
db.exec(`create table if not exists counter(mac text primary key, rx int, tx int);
  create table if not exists usage(hour int, mac text, down int, up int, primary key(hour, mac));`);
const get = async (p) => { const r = await fetch(HUB + p, { headers: { Referer: HUB + "/basic_-_my_devices.htm" }, signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); };
const un = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
function rows(js, name) {
  const at = js.search(new RegExp("var " + name + "\\s*=")); if (at < 0) throw new Error("no " + name);
  const end = js.indexOf("\nvar ", at + 5), block = js.slice(at, end < 0 ? undefined : end);
  return block.split(/(?=\{\w+:')/).slice(1).map((r) => Object.fromEntries([...r.matchAll(/(\w+):'(.*?)'/g)].map((m) => [m[1], un(m[2])])));
}
const when = (s) => { const t = Date.parse((s || "").replaceAll("/", "-").replace(" ", "T")); return Number.isFinite(t) ? t / 1000 : null; };
const dayStart = (n = 0) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return d / 1000; };
let S = { at: 0, devices: [], rates: new Map() }, prevAt = 0, failed = false, busy = false, liveUntil = 0, tried = 0, statusAt = 0, status = "", samples = [];

async function poll() {
  if (busy) return; busy = true; tried = Date.now();
  try {
    const js = await get("/cgi/cgi_basicMyDevice.js"), devices = rows(js, "known_device_list").filter((d) => d.mac && d.activity), now = Date.now() / 1000;
    if (!devices.length) throw new Error("empty list");
    const totals = new Map(); // One device can have several rows.
    for (const r of rows(js, "rate")) { const m = (r.mac || "").toUpperCase(), t = totals.get(m) || [0, 0]; totals.set(m, [t[0] + (+r.rx || 0), t[1] + (+r.tx || 0)]); }
    const known = new Set(devices.map((d) => d.mac.toUpperCase())), hour = Math.floor(now / 3600) * 3600, rates = new Map();
    db.exec("begin");
    try {
      const had = db.prepare("select rx, tx from counter where mac=?"), put = db.prepare("insert or replace into counter values(?,?,?)");
      const add = db.prepare("insert into usage values(?,?,?,?) on conflict(hour, mac) do update set down=down+excluded.down, up=up+excluded.up");
      const first = !db.prepare("select 1 from counter limit 1").get();
      for (const [m, [rx, tx]] of totals) {
        if (!known.has(m)) continue;
        const o = had.get(m); put.run(m, rx, tx);
        // A smaller number means the hub restarted and began counting again.
        const reset = o && (rx < o.rx || tx < o.tx), down = first ? 0 : !o || reset ? rx : rx - o.rx, up = first ? 0 : !o || reset ? tx : tx - o.tx;
        if (down || up) add.run(hour, m, down, up);
        if (prevAt) rates.set(m, [(8 * down) / (now - prevAt), (8 * up) / (now - prevAt)]);
      }
      db.exec("commit");
    } catch (e) { db.exec("rollback"); throw e; }
    if (Date.now() - statusAt > 60000) { status = await get("/cgi/cgi_basicStatus.js").catch(() => ""); statusAt = Date.now(); }
    const st = status;
    S = { at: now, devices, totals, rates, win: prevAt ? now - prevAt : 0, since: +(st.match(/sysuptime='(\d+)'/)?.[1] ?? 0) ? statusAt / 1000 - +st.match(/sysuptime='(\d+)'/)[1] : null, wan: st ? /wan_conn_status_list=\[\['connected/.test(un(st)) : null };
    // The graph shows live readings only; a long gap starts it afresh.
    if (S.win && S.win < 90) { const v = [...rates.values()]; samples.push([Math.round(now), Math.round(v.reduce((a, r) => a + r[0], 0)), Math.round(v.reduce((a, r) => a + r[1], 0))]); samples = samples.slice(-120); }
    else samples = [];
    prevAt = now; failed = false;
  } catch (e) { failed = true; console.error(new Date().toISOString(), "hub read failed:", e.message); }
  finally { busy = false; }
}

function report() {
  let names = {}; try { names = JSON.parse(fs.readFileSync(path.join(__dirname, "names.json"), "utf8")); } catch (e) { console.error("names.json:", e.message); }
  const sums = (from) => new Map(db.prepare("select mac, sum(down) d, sum(up) u from usage where hour>=? group by mac").all(Math.floor(from)).map((r) => [r.mac, [r.d, r.u]]));
  const today = sums(dayStart()), week = sums(dayStart(6)), now = Date.now() / 1000, zero = [0, 0];
  const list = S.devices.map((d) => {
    const m = d.mac.toUpperCase(), id = m.slice(-8);
    return { id, name: names[id] || (d.name && !/^..:..:/.test(d.name) ? d.name : "Unnamed device"), named: !!names[id], type: d.device, host: d.hostname || "", ip: d.ip,
      link: d.port === "wl0" ? "Wi-Fi 5 GHz" : d.port === "wl1" ? "Wi-Fi 2.4 GHz" : "Cable", online: d.activity === "1", first: when(d.time_first_seen), last: when(d.time_last_active),
      priv: /^.[26AE]/.test(m), now: S.rates.get(m) || null, today: today.get(m) || zero, week: week.get(m) || zero, total: S.totals.get(m) || zero };
  }).filter((d) => d.online || now - (d.last || 0) < 30 * DAY || d.total[0] + d.total[1] > 1e8);
  const hours = db.prepare("select hour, sum(down) d, sum(up) u from usage group by hour order by hour").all(), days = new Map();
  for (const h of hours) { const k = new Date(h.hour * 1000).toLocaleDateString("en-CA"), v = days.get(k) || [0, 0]; days.set(k, [v[0] + h.d, v[1] + h.u]); }
  return { at: S.at, failed, since: S.since, wan: S.wan, win: S.win, devices: list, hours: hours.filter((h) => h.hour > now - 2 * DAY).map((h) => [h.hour, h.d, h.u]), days: [...days].slice(-60).map(([d, v]) => [d, ...v]) };
}
http.createServer((req, res) => {
  if (HOSTS.includes(req.headers.origin)) res.setHeader("Access-Control-Allow-Origin", req.headers.origin);
  res.setHeader("Vary", "Origin"); res.setHeader("Cache-Control", "no-store");
  if (req.method === "GET" && req.url === "/live.json") {
    liveUntil = Date.now() + 40000;
    if (Date.now() - tried >= 14000) poll();
    if (!S.win) { res.statusCode = 503; return res.end(); }
    res.setHeader("Content-Type", "application/json");
    return res.end(JSON.stringify({ at: S.at, win: S.win, samples, devices: Object.fromEntries([...S.rates].filter(([, r]) => r[0] + r[1] > 0).map(([m, r]) => [m.slice(-8), r.map(Math.round)])) }));
  }
  if (req.method !== "GET" || req.url !== "/network.json") { res.statusCode = 404; return res.end(); }
  if (!S.at) { res.statusCode = 503; return res.end(); }
  try { const b = JSON.stringify(report()); res.setHeader("Content-Type", "application/json"); res.end(b); } catch (e) { console.error(e.message); res.statusCode = 500; res.end(); }
}).listen(3012, () => console.log("network service ready"));
poll(); setInterval(() => { if (Date.now() - tried >= (Date.now() < liveUntil ? 15000 : 5 * 60000)) poll(); }, 2500);
