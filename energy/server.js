// Serves /energy.json for the Homepage energy panel.
// Reads Home Assistant's database read-only; it cannot control anything.
const http = require("http");
const { DatabaseSync } = require("node:sqlite");
const DB = "/ha/home-assistant_v2.db";
const SITE = JSON.parse(require("fs").readFileSync("/app/site/site.json", "utf8")), C = SITE.energy || {};
const E = C.electricity;
const G = C.gas;
const XE = C.electricityHistory;
const XG = C.gasHistory;
const W = C.washer || "none_";
// Only the dashboard's own addresses may read this from a browser.
const HOSTS = (process.env.DASHBOARD_HOSTS || "").split(",").map((h) => "http://" + h);
const DAYS = 30;
const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function read(n = 31, full = false) {
  const db = new DatabaseSync(DB, { readOnly: true });
  try {
    db.exec("PRAGMA busy_timeout=5000");
    const latestQ = db.prepare(`select s.state, s.last_updated_ts t from states s join states_meta m using(metadata_id)
      where m.entity_id=? and s.state not in ('unknown','unavailable') order by s.last_updated_ts desc limit 1`);
    const latest = (id) => {
      const r = latestQ.get(id);
      return r && Number.isFinite(+r.state) ? { v: +r.state, t: r.t } : null;
    };
    const meta = (id) => db.prepare("select id from statistics_meta where statistic_id=?").get(id)?.id ?? -1;
    const hourly = (id, from) => db.prepare("select start_ts t, state, sum from statistics where metadata_id=? and start_ts>=? order by start_ts").all(meta(id), from);
    const now = Date.now() / 1000;
    const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
    const dayStart = midnight / 1000;
    const today = (id) => { const r = latest(id); return r && r.t >= dayStart ? r.v : null; };
    // The running total at this time yesterday (only if that reading belongs to yesterday).
    const y = new Date(); y.setDate(y.getDate() - 1);
    const yStart = new Date(midnight); yStart.setDate(yStart.getDate() - 1);
    const sameTime = (id) => db.prepare(`select state from statistics_short_term where metadata_id=? and start_ts>=? and start_ts<=?
      order by start_ts desc limit 1`).get(meta(id), yStart / 1000, y / 1000 - 300)?.state ?? null;

    const from = new Date(midnight); if (full) n = Math.min(800, Math.floor((Date.now() / 1000 - db.prepare("select min(start_ts) t from statistics where metadata_id=?").get(meta(XE)).t) / 86400) + 1);
    from.setDate(from.getDate() - n + 1);
    // Octopus's confirmed figures for complete days, else Home Assistant's live total.
    function daily(ext, base) {
      const live = {}, conf = {}, count = {}, stand = {};
      for (const r of hourly(base + "current_accumulative_cost", from / 1000)) { const k = dayKey(new Date(r.t * 1000)); live[k] = Math.max(live[k] ?? 0, r.state ?? 0); }
      for (const r of hourly(base + "current_standing_charge", from / 1000)) if (r.state) stand[dayKey(new Date(r.t * 1000))] = r.state;
      const lastStand = latest(base + "current_standing_charge")?.v ?? Object.values(stand).at(-1);
      let prev = null;
      for (const r of hourly(ext, from / 1000 - 3600)) {
        const k = dayKey(new Date(r.t * 1000));
        // Skip steps across a gap or where Octopus's running total was reset.
        if (prev && r.t >= from / 1000 && r.t - prev.t === 3600 && r.sum >= prev.sum - 1e-6) { conf[k] = (conf[k] ?? 0) + r.sum - prev.sum; count[k] = (count[k] ?? 0) + 1; }
        prev = r;
      }
      return (k) => ((count[k] ?? 0) >= 23 && (stand[k] ?? lastStand) != null ? conf[k] + (stand[k] ?? lastStand) : live[k] ?? null);
    }
    const de = daily(XE, E), dg = daily(XG, G), days = [];
    const todayCost = { elec: today(E + "current_accumulative_cost"), gas: today(G + "current_accumulative_cost") };
    for (let i = 0; i < n; i++) {
      const d = new Date(from); d.setDate(d.getDate() + i);
      const k = dayKey(d), last = i === n - 1;
      days.push({ d: k, elec: last ? todayCost.elec : de(k), gas: last ? todayCost.gas : dg(k) });
    }
    if (full) {
      // Hour by hour: Octopus's confirmed figures, else Home Assistant's live ones.
      const H = new Map(), at = (t) => H.get(t) || H.set(t, [t, null, null, null, null]).get(t);
      const fill = (id, i, scale = 1) => { let p = null; for (const r of hourly(id, from / 1000 - 3600)) { if (p && r.t - p.t === 3600 && r.sum >= p.sum - 1e-6) { const h = at(r.t); h[i] ??= +((r.sum - p.sum) * scale).toFixed(4); } p = r; } };
      fill(XE.replace("_cost", "_consumption"), 1); fill(XE, 2); fill(XG.replace("_cost", "_consumption_kwh"), 3); fill(XG, 4);
      fill(E + "current_accumulative_consumption", 1); fill(E + "current_accumulative_consumption", 2, latest(E + "current_rate")?.v ?? 0);
      fill(G + "current_accumulative_consumption_kwh", 3); fill(G + "current_accumulative_consumption_kwh", 4, latest(G + "current_rate")?.v ?? 0);
      return { hours: [...H.values()].filter((h) => h[0] >= from / 1000).sort((a, b) => a[0] - b[0]), days };
    }
    // This month so far, and the daily standing charges that every daily cost includes.
    const mk = dayKey(new Date()).slice(0, 7), md = days.filter((d) => d.d.startsWith(mk)), tot = (k) => md.reduce((a, d) => a + (d[k] ?? 0), 0);
    return {
      month: { elec: tot("elec"), gas: tot("gas"), missing: md.filter((d) => d.elec == null || d.gas == null).length },
      standing: { elec: latest(E + "current_standing_charge")?.v ?? null, gas: latest(G + "current_standing_charge")?.v ?? null },
      now, demand: latest(E + "current_demand"),
      elec: { kwh: today(E + "current_accumulative_consumption"), cost: todayCost.elec, yesterday: sameTime(E + "current_accumulative_cost") },
      gas: { kwh: today(G + "current_accumulative_consumption_kwh"), cost: todayCost.gas, yesterday: sameTime(G + "current_accumulative_cost") },
      rate: latest(E + "current_rate")?.v ?? null,
      washer: { w: latest(W + "current_consumption"), kwh: today(W + "today_s_consumption") },
      power: db.prepare("select start_ts t, mean w from statistics_short_term where metadata_id=? and start_ts>=? order by start_ts").all(meta(E + "current_demand"), now - 86400).map((r) => [r.t, Math.round(r.w)]),
      days: days.slice(-DAYS),
    };
  } finally { db.close(); }
}

let cache = null, at = 0, hist = null, histAt = 0;
http.createServer((req, res) => {
  const o = req.headers.origin;
  if (HOSTS.includes(o)) res.setHeader("Access-Control-Allow-Origin", o);
  res.setHeader("Vary", "Origin");
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET" || !["/energy.json", "/history.json"].includes(req.url)) { res.statusCode = 404; return res.end(); }
  try {
    if (req.url === "/history.json") {
      if (Date.now() - histAt > 600000) { hist = JSON.stringify(read(DAYS, true)); histAt = Date.now(); }
      res.setHeader("Content-Type", "application/json");
      return res.end(hist);
    }
    if (Date.now() - at > 20000) { cache = JSON.stringify(read()); at = Date.now(); }
    res.setHeader("Content-Type", "application/json");
    res.end(cache);
  } catch (e) {
    console.error(new Date().toISOString(), e.message);
    res.statusCode = 503; res.end();
  }
}).listen(3010, () => console.log("energy service ready"));
