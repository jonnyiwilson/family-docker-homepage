// Checks a few things every minute and sends alerts to your phone through Home Assistant.
// Change limits or switch alerts off in settings.json; it is re-read every minute.
const fs = require("fs"), path = require("path");
const { electricity: E, gas: G, washer: W = "none_" } = JSON.parse(fs.readFileSync("/app/site/site.json", "utf8")).energy || {};
const HOUR = 3600;

// The heater adds about 1,150 W for 2-3 minutes, about 8 times an hour. Returns every run; the last has no end if it is still going.
function heaterRuns(p) {
  const pulses = [];
  for (let i = 1; i < p.length; i++) {
    const base = Math.min(...p.slice(Math.max(0, i - 3), i).map((x) => x.v)), jump = p[i].v - base;
    if (jump < 850 || jump > 1500 || p[i].t - p[i - 1].t >= 200) continue;
    let k = i + 1;
    while (k < p.length && p[k].v - base > 600 && p[k].t - p[i].t < 420) k++;
    if (k < p.length && p[k].v - base <= 600) pulses.push(p[i].t);
    i = k;
  }
  if (!p.length) return [];
  const runs = []; let on = null;
  const end = p.at(-1).t, start = p[0].t + HOUR;
  for (let t = end - Math.floor((end - start) / 600) * 600; t <= end; t += 600) {
    const n = pulses.filter((x) => x > t - HOUR && x <= t).length;
    if (n >= 5) { if (!on) on = runs.length && t - HOUR <= runs.at(-1).to + 1800 ? runs.pop().from : t - HOUR; } else if (n < 4) { if (on) runs.push({ from: on, to: Math.max(on, ...pulses.filter((x) => x <= t)) }); on = null; }
  }
  if (on) runs.push({ from: on, to: null });
  return runs;
}
const heaterSince = (p) => { const r = heaterRuns(p).at(-1); return r && !r.to ? r.from : null; };
// Finished means at least 15 minutes of running, then 5 minutes below 5 W.
function washes(w, now) {
  const out = []; let run = null, low = null;
  w.forEach((x, i) => {
    const until = w[i + 1]?.t ?? now;
    if (x.v >= 10) { run ??= x.t; low = null; }
    else if (run && x.v < 5) { low ??= x.t; if (until - low >= 300) { if (low - run > 900) out.push({ from: run, to: low }); run = low = null; } }
  });
  return out;
}
module.exports = { heaterRuns, heaterSince, washes };
if (require.main !== module) return;

const { DatabaseSync } = require("node:sqlite"), FILE = "/data/state.json";
let S = { sent: {}, held: [], apps: {}, devices: null, last: {} };
if (fs.existsSync(FILE)) S = { ...S, ...JSON.parse(fs.readFileSync(FILE, "utf8")) };
const save = () => { fs.writeFileSync(FILE + ".new", JSON.stringify(S)); fs.renameSync(FILE + ".new", FILE); };
const log = (...a) => console.log(new Date().toISOString(), ...a);
const dur = (s) => { const h = Math.floor(s / HOUR), m = Math.round((s % HOUR) / 60); return h ? `${h} hour${h > 1 ? "s" : ""}${m && h < 6 ? ` ${m} min` : ""}` : `${m} min`; };
const hm = (t) => new Date(t * 1000).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

// Home Assistant answers OK even when nothing is listening (while it starts up, for example),
// so look in its history for the phone's notification being used.
async function confirmed(from) {
  for (let i = 0; i < 12; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const db = new DatabaseSync("/ha/home-assistant_v2.db", { readOnly: true });
    try { if (db.prepare("select 1 from states where metadata_id=(select metadata_id from states_meta where entity_id=?) and last_updated_ts>=? and state like '20%' limit 1").get(process.env.PHONE, from)) return true; }
    catch {} finally { db.close(); }
  }
  return false;
}
async function deliver(m) {
  const from = Date.now() / 1000 - 1;
  const r = await fetch(`${process.env.HA_URL}/api/webhook/${process.env.ALERT_WEBHOOK}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: m.title, message: m.message }), signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error("Home Assistant answered " + r.status);
  m.tries = (m.tries || 0) + 1;
  if (await confirmed(from)) return log("sent:", m.title);
  // Stop after 3 tries, so a recording fault can't turn into endless repeats.
  if (m.tries >= 3) return log("gave up, not confirmed:", m.title);
  throw new Error("not confirmed by Home Assistant");
}
// Each key is sent once. Messages that can wait are held overnight.
function alert(key, title, message, urgent = false) {
  if (S.sent[key]) return;
  S.sent[key] = Date.now() / 1000; S.held.push({ title, message, urgent });
}
async function flush(q) {
  const h = new Date().getHours(), quiet = q && (q.from > q.to ? h >= q.from || h < q.to : h >= q.from && h < q.to), keep = [];
  for (const m of S.held) { if (quiet && !m.urgent) { keep.push(m); continue; } try { await deliver(m); } catch (e) { log("could not send, will retry:", e.message); keep.push(m); } }
  S.held = keep;
}
async function morningText() {
  const get = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error("answered " + r.status); return r.json(); };
  const [t, e] = await Promise.allSettled([get(process.env.TODAY_URL), get(process.env.ENERGY_URL)]), out = [];
  if (t.status === "rejected" && e.status === "rejected") throw new Error("today and energy services unavailable");
  const w = t.value?.weather?.data?.days?.[0], cal = t.value?.calendar, mid = new Date().setHours(0, 0, 0, 0), next = new Date(mid); next.setDate(next.getDate() + 1);
  const sky = (c) => (c <= 1 ? "Mostly clear" : c <= 3 ? "Cloudy" : c <= 48 ? "Foggy" : c <= 57 ? "Drizzle" : c <= 67 ? "Rain" : c <= 77 ? "Snow" : c <= 82 ? "Showers" : c <= 86 ? "Snow showers" : "Thunderstorms");
  if (w) out.push(`${sky(w.code)}, ${Math.round(w.lo)}° to ${Math.round(w.hi)}°, ${w.rain ?? 0}% chance of rain.`);
  if (cal?.data?.setup) { const L = cal.data.events.filter((x) => x.start < +next && (x.end > mid || x.start >= mid)); out.push(L.length ? "Today: " + L.slice(0, 5).map((x) => (x.allDay || x.start < mid ? "" : hm(x.start / 1000) + " ") + x.title).join(", ") + (L.length > 5 ? ` and ${L.length - 5} more` : "") + "." : "Nothing in the calendar today."); }
  const y = e.value?.days?.at(-2); if (y && y.elec != null && y.gas != null) out.push(`Energy cost £${(y.elec + y.gas).toFixed(2)} yesterday.`);
  return { title: "Good morning", message: out.join("\n") };
}
const rules = {
  readings(c, now) {
    const db = new DatabaseSync("/ha/home-assistant_v2.db", { readOnly: true });
    try {
      db.exec("PRAGMA busy_timeout=5000");
      const series = (id, h) => db.prepare(`select last_updated_ts t, state from states where metadata_id=(select metadata_id from states_meta where entity_id=?) and last_updated_ts>? and state not in ('unknown','unavailable') order by 1`).all(id, now - h * HOUR).map((r) => ({ t: r.t, v: +r.state })).filter((r) => Number.isFinite(r.v));
      const power = series(E + "current_demand", 72), age = power.length ? now - power.at(-1).t : Infinity;
      if (c.noReadings?.on && age > c.noReadings.afterHours * HOUR) alert("stale" + Math.round((power.at(-1)?.t ?? 0) / 60), "No energy readings", `Home Assistant hasn't had an electricity reading for ${age === Infinity ? "3 days or more" : dur(age)}.`);
      if (c.heater?.on && age < 1800) {
        const on = heaterSince(power), long = on && now - on;
        if (!on) S.last.heater = null;
        else if (long > c.heater.afterHours * HOUR && (!S.last.heater || now - S.last.heater > c.heater.remindEveryHours * HOUR)) { S.last.heater = now; alert("heater" + Math.round(now), "Heater still on", `It looks like the heater has been on for ${dur(long)}, costing roughly ${Math.round(8.5 * long / HOUR) >= 100 ? "£" + (0.085 * long / HOUR).toFixed(2) : Math.round(8.5 * long / HOUR) + "p"} so far.`, true); }
      }
      if (c.washer?.on) for (const w of washes(series(W + "current_consumption", 12), now)) if (now - w.to < 1200) alert("wash" + Math.round(w.to), "Washer dryer finished", `It finished at ${hm(w.to)} after ${dur(w.to - w.from)}.`);
      if (c.cost?.on) {
        const day = new Date().toLocaleDateString("en-CA"), mid = new Date().setHours(0, 0, 0, 0) / 1000;
        const one = (id) => { const r = series(id, 24).at(-1); return r && r.t >= mid + 120 ? r.v : 0; }, e = one(E + "current_accumulative_cost"), g = one(G + "current_accumulative_cost");
        if (e + g >= c.cost.pounds) alert("cost" + day, `Energy has passed £${c.cost.pounds} today`, `£${(e + g).toFixed(2)} by ${hm(now)}: electricity £${e.toFixed(2)}, gas £${g.toFixed(2)}.`);
      }
    } finally { db.close(); }
  },
  nas(c) {
    if (!c.nas?.on || !fs.existsSync("/mnt/media-nas/Media")) return;
    const s = fs.statfsSync("/mnt/media-nas"), pc = (100 * (s.blocks - s.bfree)) / (s.blocks - s.bfree + s.bavail);
    if (pc >= c.nas.percent) alert("nas", "NAS is getting full", `${Math.round(pc)}% used, with ${Math.round((s.bavail * s.bsize) / 1e9)} GB free.`);
    else if (pc < c.nas.percent - 2) delete S.sent.nas;
  },
  async apps(c, now) {
    if (!c.apps?.on) return;
    const r = await fetch(process.env.DOCKER + "/containers/json?all=1", { signal: AbortSignal.timeout(10000) }); if (!r.ok) throw new Error("docker " + r.status);
    const list = await r.json(), seen = new Set();
    for (const a of list) {
      const n = a.Names[0].slice(1), ok = a.State === "running" && !/unhealthy/.test(a.Status), st = (S.apps[n] ??= { up: now, bad: null }); seen.add(n);
      if (ok) { if (st.told) alert("back" + n + Math.round(now), `${n} is back`, `${n} is running again.`); st.bad = null; st.told = false; continue; }
      st.bad ??= now;
      // Ignore short-lived containers and brief restarts.
      if (!st.told && st.bad - st.up > HOUR && now - st.bad >= c.apps.afterMinutes * 60) { st.told = true; alert("down" + n + Math.round(st.bad), `${n} has ${a.State === "running" ? "a problem" : "stopped"}`, `${n} has been ${a.State === "running" ? "failing its health check" : "stopped"} for ${dur(now - st.bad)}.`); }
    }
    for (const n in S.apps) if (!seen.has(n)) delete S.apps[n];
  },
  // One message each morning: weather, today's calendar and yesterday's energy cost.
  async morning(c) {
    const h = new Date().getHours(), day = new Date().toLocaleDateString("en-CA"), at = c.morning?.hour;
    if (!c.morning?.on || h < at || h >= at + 3 || S.sent["morning" + day]) return;
    const m = await morningText(); alert("morning" + day, m.title, m.message);
  },
  async devices(c, now) {
    const r = await fetch(process.env.NETWORK_URL, { signal: AbortSignal.timeout(10000) }); if (!r.ok) return;
    const d = await r.json(), first = !S.devices; S.devices ??= {};
    for (const x of d.devices) {
      if (S.devices[x.id]) continue;
      S.devices[x.id] = 1;
      // Apple Watches change ID often, so they would alert again and again.
      if (!first && c.newDevice?.on && now - (x.first ?? 0) < 2 * 86400 && !/watch/i.test(x.name)) alert("dev" + x.id, "New device on your network", `${x.name} joined at ${hm(x.first)} (${x.ip}, ${x.link}).`);
    }
  },
};
async function tick() {
  let c; try { c = JSON.parse(fs.readFileSync(path.join(__dirname, "settings.json"), "utf8")); } catch (e) { return log("settings.json can't be read:", e.message); }
  const now = Date.now() / 1000;
  for (const k in rules) { try { await rules[k](c, now); } catch (e) { log(k, "check failed:", e.message); } }
  await flush(c.quiet);
  for (const k in S.sent) if (k !== "nas" && now - S.sent[k] > 14 * 86400) delete S.sent[k];
  save();
}
if (process.argv[2] === "preview") morningText().then((m) => console.log(m.title + "\n" + m.message));
else (async () => { log("alerts ready"); for (;;) { await tick(); await new Promise((r) => setTimeout(r, 60000)); } })();
