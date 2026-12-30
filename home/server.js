// Lights, what's playing on Plex, and heater and washer dryer costs for the dashboard.
// Lights are switched by one Home Assistant automation that only accepts the list below.
const http = require("http"), fs = require("fs"), { DatabaseSync } = require("node:sqlite");
const { heaterRuns, washes } = require("/app/alerts/server.js");
const env = process.env, HOSTS = (env.DASHBOARD_HOSTS || "").split(",").map((h) => "http://" + h);
const SITE = JSON.parse(fs.readFileSync("/app/site/site.json", "utf8"));
const H = require("/app/site/health.js"), { electricity: E, washer: W = "none_" } = SITE.energy || {}, FILE = "/data/runs.json";
// Only lights listed in site.json can be switched. Keep appliance plugs out of that list, so nobody cuts their power by accident.
const LIGHTS = (SITE.rooms || []).flatMap((r) => Object.entries(r.lights || {}).map(([id, name]) => [id, `${r.name} ${name}`]));
const HEATER_PER_HOUR = 0.085, HOUR = 3600;
const log = (...a) => console.log(new Date().toISOString(), ...a);
function db(fn) { const d = new DatabaseSync("/ha/home-assistant_v2.db", { readOnly: true }); try { d.exec("PRAGMA busy_timeout=5000"); return fn(d); } finally { d.close(); } }

const lights = () => db((d) => {
  const q = d.prepare("select state from states where metadata_id=(select metadata_id from states_meta where entity_id=?) order by last_updated_ts desc limit 1");
  return LIGHTS.map(([id, name]) => { const s = q.get(id)?.state; return { id, name, on: s === "on" ? true : s === "off" ? false : null }; });
});

// Home Assistant keeps about 10 days of detail, so finished runs are also saved here.
function keep(old, now, start) {
  const out = old.filter((o) => !now.some((n) => n.from < (o.to ?? Infinity) + 600 && (n.to ?? Infinity) > o.from - 600) && o.to && o.to < start + 2 * HOUR);
  return [...out, ...now.map((n) => { const o = old.find((x) => x.from < start + 2 * HOUR && (x.to ?? Infinity) >= n.from - 600 && x.from <= n.from); return o ? { ...n, from: o.from, kwh: o.kwh > (n.kwh ?? 0) ? o.kwh : n.kwh } : n; })].sort((a, b) => a.from - b.from).slice(-2000);
}
function costs() {
  return db((d) => {
    const now = Date.now() / 1000;
    const series = (id) => d.prepare("select last_updated_ts t, state from states where metadata_id=(select metadata_id from states_meta where entity_id=?) and state not in ('unknown','unavailable') order by 1").all(id).map((r) => ({ t: r.t, v: +r.state })).filter((r) => Number.isFinite(r.v));
    const p = series(E + "current_demand"), w = series(W + "current_consumption"), rate = series(E + "current_rate").at(-1)?.v ?? null;
    let saved = { heater: [], washer: [] }; try { saved = JSON.parse(fs.readFileSync(FILE, "utf8")); } catch {}
    const hr = heaterRuns(p);
    // No reading for half an hour: we can't say it's still on.
    const stale = !p.length || now - p.at(-1).t > 1800; if (stale && hr.length && !hr.at(-1).to) hr.at(-1).to = p.at(-1).t;
    const wr = washes(w, now).map((r) => {
      let wh = 0; w.forEach((x, i) => { const a = Math.max(x.t, r.from), b = Math.min(w[i + 1]?.t ?? now, r.to); if (b > a) wh += (x.v * (b - a)) / HOUR; });
      return { ...r, kwh: +(wh / 1000).toFixed(3) };
    });
    saved = { heater: keep(saved.heater, hr, p[0]?.t ?? now), washer: keep(saved.washer, wr, w[0]?.t ?? now) };
    fs.writeFileSync(FILE + ".new", JSON.stringify(saved)); fs.renameSync(FILE + ".new", FILE);
    // Monthly washer use from its own monthly counter. The first hour is skipped as it can still show last month's total.
    const hours = (id, col) => d.prepare(`select start_ts t, ${col} v from statistics where metadata_id=(select id from statistics_meta where statistic_id=?) and ${col} is not null order by 1`).all(id);
    const key = (t) => new Date(t * 1000).toLocaleDateString("en-CA"), months = {}, rates = {}, mr = {}, C = W + "this_month_s_consumption";
    for (const r of hours(E + "current_rate", "mean")) { rates[key(r.t)] = r.v; (mr[key(r.t).slice(0, 7)] ??= []).push(r.v); }
    const read = hours(C, "state"), live = series(C).at(-1); if (live) read.push(live);
    for (const r of read) { const x = new Date(r.t * 1000); if (x.getDate() === 1 && x.getHours() === 0) continue; const m = (months[key(r.t).slice(0, 7)] ??= { washer: 0, kwh: 0, heater: 0, hours: 0 }); m.kwh = Math.max(m.kwh, r.v); }
    for (const k in months) months[k].washer = months[k].kwh * (mr[k] ? mr[k].reduce((a, b) => a + b, 0) / mr[k].length : rate ?? 0);
    const first = read[0] && key(read[0].t);
    // A heater run over midnight on the 1st is split between the two months.
    for (const r of saved.heater) for (let a = r.from, end = r.to ?? now; a < end; ) { const x = new Date(a * 1000), b = Math.min(end, new Date(x.getFullYear(), x.getMonth() + 1, 1) / 1000), m = (months[key(a).slice(0, 7)] ??= { washer: 0, kwh: 0, heater: 0, hours: 0 }); m.hours += (b - a) / HOUR; m.heater += ((b - a) / HOUR) * HEATER_PER_HOUR; a = b; }
    return {
      rate, first, heaterFrom: saved.heater[0]?.from ?? p[0]?.t, heaterOn: saved.heater.at(-1)?.to === null ? saved.heater.at(-1).from : null, perHour: HEATER_PER_HOUR,
      heater: saved.heater.slice(-12).reverse(), washer: saved.washer.slice(-12).reverse().map((r) => ({ ...r, cost: r.kwh * (rates[key(r.from)] ?? rate ?? 0) })),
      months: Object.entries(months).sort().slice(-12).map(([m, v]) => ({ m, ...v })),
    };
  });
}

const PLEX = env.PLEX_URL, plex = (p) => fetch(PLEX + p, { headers: { "X-Plex-Token": env.PLEX_TOKEN, Accept: "application/json" }, signal: AbortSignal.timeout(6000) });
let art = new Map();
async function playing() {
  const r = await plex("/status/sessions"); if (!r.ok) throw new Error("Plex answered " + r.status);
  const list = (await r.json()).MediaContainer?.Metadata || [], next = new Map();
  const out = list.map((m) => {
    const thumb = m.grandparentThumb || m.parentThumb || m.thumb, id = String(m.sessionKey).replace(/\W/g, "") + "-" + String(m.ratingKey).replace(/\W/g, "");
    if (/^\/library\/[\w/.-]+$/.test(thumb || "")) next.set(id, thumb);
    return { id, art: next.has(id), title: m.grandparentTitle || m.title, note: m.type === "episode" ? `S${m.parentIndex} E${m.index}, ${m.title}` : m.type === "track" ? m.title : m.year ? String(m.year) : "", who: m.User?.title || "", where: m.Player?.title || m.Player?.product || "", state: m.Player?.state || "playing", at: m.viewOffset || 0, len: m.duration || 0 };
  });
  art = next; return out;
}

// Is the lounge TV on, and is its web browser the app on screen?
const tv = () => db((d) => {
  const r = d.prepare("select s.state, a.shared_attrs a from states s left join state_attributes a using(attributes_id) where metadata_id=(select metadata_id from states_meta where entity_id=?) order by last_updated_ts desc limit 1").get(SITE.tv);
  let source = ""; try { source = JSON.parse(r.a).source || ""; } catch {}
  return { on: r?.state === "on", browser: r?.state === "on" && /browser/i.test(source) };
});
let tvBusy = false;

// Every app, both servers and the internet connection. The rules are in site/health.js.
const swap = { [SITE.addresses?.away]: SITE.addresses?.home }, missed = new Map();
async function health() {
  const get = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error("answered " + r.status); return r.json(); };
  const services = H.readServices(fs.readFileSync("/app/config/services.yaml", "utf8")), S = SITE.servers || {};
  const [list, net, main, nas, ...said] = await Promise.all([
    get(env.DOCKER + "/containers/json?all=1").catch(() => undefined), env.NETWORK_URL && SITE.features?.network ? get(env.NETWORK_URL).catch(() => null) : null,
    H.mainServer(S.main || { name: "Server" }), S.nas ? H.nasServer(S.nas) : null,
    ...services.map((a) => (a.href || a.siteMonitor ? H.answers(a.siteMonitor || a.href, swap) : null)),
  ]);
  const find = (n) => (list ? list.find((c) => c.Names.some((x) => x.slice(1) === n)) ?? null : undefined);
  const apps = services.map((a, i) => {
    // One missed reply can be a blip, so only count it when it happens twice running.
    const n = said[i] === false ? (missed.get(a.name) || 0) + 1 : 0; missed.set(a.name, n);
    const [state, note] = a.name === S.nas?.app && nas ? [nas.state, nas.notes[0] || ""] : H.judge(a.container ? find(a.container) : null, n === 1 ? null : said[i], !!a.container);
    return { name: a.name, state, note };
  });
  // Helpers such as databases aren't on the page, but still matter. One-off containers started by hand are left out.
  const shown = new Set(services.map((a) => a.container)), rest = (list || []).filter((c) => !c.Names.some((x) => shown.has(x.slice(1))) && c.Labels?.["com.docker.compose.project"]);
  const other = rest.map((c) => { const [state, note] = H.judge(c, null); return { name: c.Names[0].slice(1), state, note }; });
  const wan = !net || net.failed ? null : net.wan ?? null, all = [...apps, ...other];
  if (main && list === undefined) { main.state = "unknown"; main.notes.push("Can't read which apps are running"); }
  main.apps = { total: list ? all.length : null, healthy: all.filter((a) => a.state === "healthy").length };
  return { apps, other: other.filter((a) => a.state !== "healthy"), servers: [main, nas].filter(Boolean), wan, state: H.worst([...all.map((a) => a.state), main.state, nas?.state || "healthy", wan === false ? "offline" : "healthy"]) };
}

const on = SITE.features || {}, state = {};
const parts = { health: [health, 30000], ...(on.lights && { lights: [async () => lights(), 1500] }), ...(env.PLEX_URL && on.media && { playing: [playing, 8000] }), ...(on.energy && { costs: [async () => costs(), 600000] }) };
async function refresh(k) {
  const [fn, every] = parts[k], s = (state[k] ??= { data: null, tried: 0, failed: false });
  if (s.busy) return s.busy;
  if (Date.now() - s.tried < every && !(s.failed && Date.now() - s.tried > 30000)) return;
  s.tried = Date.now();
  s.busy = (async () => { try { s.data = await fn(); s.failed = false; } catch (e) { if (!s.failed) log(k, "failed:", e.name, String(e.message).slice(0, 120)); s.failed = true; } s.busy = null; })();
  return s.busy;
}
http.createServer(async (req, res) => {
  const o = req.headers.origin, end = (c, b) => { res.statusCode = c; res.end(b); };
  if (HOSTS.includes(o)) { res.setHeader("Access-Control-Allow-Origin", o); res.setHeader("Access-Control-Allow-Headers", "Content-Type"); }
  res.setHeader("Vary", "Origin"); res.setHeader("Cache-Control", "no-store");
  if (req.method === "OPTIONS") return end(HOSTS.includes(o) ? 204 : 403);
  const a = req.method === "GET" && req.url.match(/^\/art\/([\w-]{1,60})$/);
  if (a) {
    try { const t = art.get(a[1]); if (!t) return end(404); const r = await plex(`/photo/:/transcode?width=300&height=450&minSize=1&url=${encodeURIComponent(t)}`); if (!r.ok || !/^image\//.test(r.headers.get("content-type") || "")) return end(404); res.setHeader("Content-Type", r.headers.get("content-type")); return res.end(Buffer.from(await r.arrayBuffer())); }
    catch { return end(404); }
  }
  if (req.method === "POST" && req.url === "/tv" && SITE.tv) {
    if (!HOSTS.includes(o) || !/^application\/json/.test(req.headers["content-type"] || "")) return end(403);
    if (tvBusy) return end(409);
    tvBusy = true;
    try {
      const r = await fetch(`${env.HA_URL}/api/webhook/${env.TV_WEBHOOK}`, { method: "POST", signal: AbortSignal.timeout(8000) }); if (!r.ok) throw 0;
      // Waking can take a minute. Report what the TV itself says, not just that we asked.
      let s = {}; for (let i = 0; i < 45 && !s.browser; i++) { await new Promise((x) => setTimeout(x, 2000)); s = tv(); }
      log("show on TV:", s.browser ? "opened" : s.on ? "TV on, page not confirmed" : "TV did not wake");
      res.setHeader("Content-Type", "application/json"); return end(200, JSON.stringify(s));
    } catch { return end(502); } finally { tvBusy = false; }
  }
  if (req.method === "POST" && req.url === "/light") {
    // Only the dashboard's own page may switch lights, not other websites open on a device here.
    if (!HOSTS.includes(o) || !/^application\/json/.test(req.headers["content-type"] || "")) return end(403);
    try {
      let b = ""; for await (const c of req) { b += c; if (b.length > 500) return end(413); }
      const { id, on } = JSON.parse(b); if (!LIGHTS.some((l) => l[0] === id) || typeof on !== "boolean") return end(400);
      const r = await fetch(`${env.HA_URL}/api/webhook/${env.LIGHT_WEBHOOK}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ entity: id, to: on ? "on" : "off" }), signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw 0;
      // Home Assistant answers OK regardless, so wait until the light itself reports the change.
      for (let i = 0; i < 20; i++) { await new Promise((x) => setTimeout(x, 500)); if (lights().find((l) => l.id === id).on === on) { state.lights = { data: lights(), tried: Date.now() }; log(id, on ? "on" : "off"); return end(200, "{}"); } }
      return end(504);
    } catch { return end(502); }
  }
  if (req.method !== "GET" || req.url !== "/home.json") return end(404);
  // Lights are quick and need to be current. The rest answers at once with its last figures while newer ones are fetched.
  const all = Promise.all(Object.keys(parts).map(refresh)); if (Object.keys(parts).some((k) => !state[k]?.data && !state[k]?.failed)) await all; else await state.lights?.busy;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(Object.fromEntries(Object.entries(state).map(([k, s]) => [k, { data: s.data, failed: !!s.failed }]))));
}).listen(3013, () => log("home service ready"));
