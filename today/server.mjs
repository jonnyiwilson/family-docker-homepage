// Serves /today.json for the Homepage Today panel: weather, calendar, films and TV.
import http from "node:http";
import fs from "node:fs";
import ICAL from "ical.js";
const SITE = JSON.parse(fs.readFileSync("/app/site/site.json", "utf8"));
const env = process.env, MIN = 60000, DAY = 86400000;
const HOSTS = (env.DASHBOARD_HOSTS || "").split(",").map((h) => "http://" + h);
const LINKS = (env.CALENDAR_ICS_URLS || "").split(/\s+/).filter(Boolean).map((u) => u.replace(/^webcal:/i, "https:"));
const midnight = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const get = async (url, headers = {}) => {
  const r = await fetch(url, { headers, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r;
};

// Every event between two dates, with repeats, moved and cancelled ones worked out.
export function events(text, from, to) {
  // iCloud writes "last day of the month" in a form ical.js misreads as every day from the 28th.
  text = text.replace(/\r?\n[ \t]/g, "").replace(/^RRULE:.*$/gm, (l) =>
    /BYMONTHDAY=28,29,30,31(;|\r?$)/.test(l) && /BYSETPOS=-1(;|\r?$)/.test(l) && !/BYDAY=/.test(l)
      ? l.replace("BYMONTHDAY=28,29,30,31", "BYMONTHDAY=-1").replace(/;BYSETPOS=-1/, "") : l);
  const root = new ICAL.Component(ICAL.parse(text)), out = [], groups = new Map();
  for (const z of root.getAllSubcomponents("vtimezone")) ICAL.TimezoneService.register(z);
  for (const v of root.getAllSubcomponents("vevent")) {
    const e = new ICAL.Event(v), g = groups.get(e.uid) || { main: null, moved: [] };
    if (e.isRecurrenceException()) g.moved.push(e); else g.main = e;
    groups.set(e.uid, g);
  }
  const cancelled = (e) => String(e.component.getFirstPropertyValue("status")).toUpperCase() === "CANCELLED";
  const add = (e, s, f) => {
    const a = s.toJSDate(), b = f ? f.toJSDate() : a;
    if (cancelled(e) || a >= to || (b <= from && !(+a === +b && a >= from))) return;
    out.push({ title: e.summary || "Busy", start: +a, end: +b, allDay: s.isDate });
  };
  for (const { main, moved } of groups.values()) {
    if (!main) { moved.forEach((e) => add(e, e.startDate, e.endDate)); continue; }
    if (!main.isRecurring()) { add(main, main.startDate, main.endDate); continue; }
    moved.forEach((e) => main.relateException(e));
    const it = main.iterator();
    for (let n = 0, t; n < 20000 && (t = it.next()); n++) {
      const o = main.getOccurrenceDetails(t);
      if (t.toJSDate() > +to + 31 * DAY) break;
      add(o.item, o.startDate, o.endDate);
    }
  }
  return out;
}

// The last good copy of each calendar's events, so one failing link can't hide the others.
const good = new Map(), PEOPLE = (SITE.personCalendars || []).map((n) => n.toLowerCase()); // these get their own card on the Family page
async function calendar() {
  if (!LINKS.length) return { setup: false, events: [] };
  const from = midnight(), to = new Date(from); to.setDate(to.getDate() + 7);
  const all = [], soon = [], names = [], month = new Date(from); month.setDate(month.getDate() + 30); let broken = 0;
  const family = [], far = new Date(from); far.setDate(far.getDate() + 60);
  for (const [i, u] of LINKS.entries()) {
    try { const text = await (await get(u)).text(); good.set(i, { name: (text.match(/^X-WR-CALNAME:(.*)$/m)?.[1] || "").trim(), list: events(text, from, far) }); }
    catch (e) { console.log(`calendar ${i + 1} failed:`, e.name === "TimeoutError" ? "timeout" : String(e.message).replace(/https?:\S+/g, "<link>").slice(0, 120)); }
    const c = good.get(i); if (!c) { broken++; continue; }
    names.push(c.name);
    const list = c.list.filter((e) => e.end > +from || e.start >= +from).sort((a, b) => a.start - b.start).map((e) => ({ ...e, cal: c.name }));
    all.push(...list.filter((e) => e.start < +to));
    soon.push(...list.filter((e) => e.start < +month));
    if (PEOPLE.includes(c.name.split(" ")[0].toLowerCase())) family.push({ name: c.name.split(" ")[0], events: list.slice(0, 60) });
  }
  if (!good.size) throw new Error("no calendar could be read");
  const seen = new Set();
  return { setup: true, family, calendars: names, broken, upcoming: soon.sort((a, b) => a.start - b.start || b.allDay - a.allDay).filter((e, i, l) => l.findIndex((x) => x.start === e.start && x.title === e.title) === i).slice(0, 80), events: all.sort((a, b) => a.start - b.start || b.allDay - a.allDay).filter((e) => { const k = e.start + e.title; return !seen.has(k) && seen.add(k); }).slice(0, 40) };
}
async function weather() {
  const q = new URLSearchParams({
    latitude: env.TODAY_LAT, longitude: env.TODAY_LON, timezone: env.TZ || "Europe/London", timeformat: "unixtime", forecast_days: 5, wind_speed_unit: "mph",
    current: "temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day",
    hourly: "temperature_2m,precipitation_probability", daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset",
  });
  const r = await (await get("https://api.open-meteo.com/v1/forecast?" + q)).json(), d = r.daily, c = r.current;
  return {
    now: { t: c.temperature_2m, feels: c.apparent_temperature, code: c.weather_code, wind: c.wind_speed_10m, day: !!c.is_day },
    rain: r.hourly.time.map((t, i) => [t, r.hourly.precipitation_probability[i]]),
    hours: r.hourly.time.map((t, i) => [t, r.hourly.temperature_2m[i], r.hourly.precipitation_probability[i]]),
    days: d.time.map((t, i) => ({ t, code: d.weather_code[i], hi: d.temperature_2m_max[i], lo: d.temperature_2m_min[i], rain: d.precipitation_probability_max[i], up: d.sunrise[i], down: d.sunset[i] })),
  };
}
const arr = async (port, key, path) => (key ? (await get(`http://${env.APPS_HOST}:${port}/api/v3/${path}`, { "X-Api-Key": key })).json() : path.startsWith("history") ? { records: [] } : []);

// Everything in Plex, so posters can open it there and be filtered by age rating.
const KIDS = new RegExp(SITE.kidsLibraries || "^(kids|children)", "i"), thumbs = new Map();
const U = /^(gb\/)?(U|Uc|G|TV-Y7?(-FV)?|TV-G)$/i, PG = /^(gb\/)?(PG|TV-PG)$/i;
// Children: in a Kids library, or rated U. Family: those plus PG. No rating means it's left out.
const ages = (rating, kidsLibrary) => { const kids = kidsLibrary || U.test(rating || ""); return { kids, family: kids || PG.test(rating || "") }; };
const tidy = (t) => (/[. ](19|20)\d\d[. ].*\d{3,4}p/.test(t) ? t.replace(/[. ](19|20)\d\d[. ].*$/, "").replace(/\./g, " ") : t); // some files are still named like downloads
async function library() {
  if (!env.PLEX_TOKEN) return null;
  const P = async (p) => (await (await get(env.PLEX_URL + p, { "X-Plex-Token": env.PLEX_TOKEN, Accept: "application/json" })).json()).MediaContainer;
  const [me, dirs] = await Promise.all([P("/identity"), P("/library/sections")]), byId = new Map(), items = [];
  const found = await Promise.all((dirs.Directory || []).filter((d) => /^(movie|show)$/.test(d.type)).map(async (d) => [d, (await P(`/library/sections/${d.key}/all?includeGuids=1`)).Metadata || []]));
  for (const [d, list] of found) for (const m of list) {
    const x = { title: tidy(m.title), note: d.type === "movie" ? "Film" : "TV", t: (m.addedAt || 0) * 1000, plex: +m.ratingKey, img: m.thumb && `plex/${m.ratingKey}`, ...ages(m.contentRating, KIDS.test(d.title)) };
    if (m.thumb) thumbs.set(String(m.ratingKey), m.thumb);
    items.push(x); for (const g of m.Guid || []) byId.set(g.id, x);
  }
  items.sort((a, b) => b.t - a.t);
  return { machine: me.machineIdentifier, byId, items };
}
async function screen() {
  const a = midnight(), b = new Date(+a + 60 * DAY), range = `start=${a.toISOString()}&end=${b.toISOString()}`;
  const R = (p) => arr(7878, env.RADARR_KEY, p), S = (p) => arr(8989, env.SONARR_KEY, p);
  const hist = "history?page=1&pageSize=150&sortKey=date&sortDirection=descending&eventType=3";
  // If Plex can't be read, the posters still show; they just don't open anything.
  const [films, tv, fh, th, lib] = await Promise.all([R("calendar?" + range), S("calendar?includeSeries=true&" + range), R(hist + "&includeMovie=true"), S(hist + "&includeSeries=true&includeEpisode=true"), library().catch((e) => { console.error(new Date().toISOString(), "plex failed:", e.name); return null; })]);
  const match = (kind, id) => { const p = id && lib?.byId.get(`${kind}://${id}`); return p ? { plex: p.plex, kids: p.kids, family: p.family } : lib ? { missing: true } : {}; };
  const next = [], kinds = { inCinemas: "in cinemas", digitalRelease: "digital release", physicalRelease: "on disc" };
  for (const f of films) for (const k in kinds) { const t = Date.parse(f[k]); if (t >= +a && t < +b) next.push({ title: f.title, note: kinds[k], t, have: f.hasFile, img: `radarr/${f.id}`, ...ages(f.certification) }); }
  for (const e of tv) next.push({ title: e.series?.title ?? "TV", note: `S${e.seasonNumber} E${e.episodeNumber}`, t: Date.parse(e.airDateUtc), have: e.hasFile, img: `sonarr/${e.seriesId}`, ...ages(e.series?.certification) });
  const added = new Map();
  for (const h of [...fh.records.map((h) => ({ title: h.movie?.title, note: "Film", t: Date.parse(h.date), img: `radarr/${h.movieId}`, ...match("tmdb", h.movie?.tmdbId) })), ...th.records.map((h) => ({ title: h.series?.title, note: h.episode ? `S${h.episode.seasonNumber} E${h.episode.episodeNumber}` : "TV", t: Date.parse(h.date), tv: true, img: `sonarr/${h.seriesId}`, ...match("tvdb", h.series?.tvdbId) }))].sort((x, y) => y.t - x.t)) {
    if (!h.title) continue;
    const had = added.get(h.title);
    if (had) { if (h.tv && had.note !== h.note) had.more = (had.more || 0) + 1; } else added.set(h.title, h);
  }
  const recent = [...added.values()], ready = recent.length || !lib ? recent : lib.items; // without Radarr and Sonarr, use Plex's own "added" dates
  return { next: next.sort((x, y) => x.t - y.t).slice(0, 30), added: ready.slice(0, 23), family: lib?.items.filter((x) => x.family).slice(0, 24) ?? null, kids: lib?.items.filter((x) => x.kids).slice(0, 24) ?? null, machine: lib?.machine ?? null };
}

// Posters come from Radarr and Sonarr, so their keys never reach the browser.
const APPS = { radarr: [7878, env.RADARR_KEY], sonarr: [8989, env.SONARR_KEY] }, posters = new Map();
async function poster(app, id) {
  const k = app + id;
  if (!posters.has(k)) {
    const [port, key] = APPS[app] || [], t = thumbs.get(id); if (app === "plex" && !t) throw new Error("not in Plex");
    const r = app === "plex" ? await get(`${env.PLEX_URL}/photo/:/transcode?width=300&height=450&minSize=1&url=${encodeURIComponent(t)}`, { "X-Plex-Token": env.PLEX_TOKEN }) : await get(`http://${env.APPS_HOST}:${port}/api/v3/mediacover/${id}/poster-250.jpg`, { "X-Api-Key": key });
    if (!/^image\//.test(r.headers.get("content-type") || "")) throw new Error("not an image");
    if (posters.size >= 140) posters.delete(posters.keys().next().value);
    posters.set(k, Buffer.from(await r.arrayBuffer()));
  }
  return posters.get(k);
}

// Each part refreshes on its own; if one fails, its last good answer is kept.
const on = SITE.features || {}, state = {};
const parts = { ...(on.weather && { weather: [weather, 30 * MIN] }), ...(on.calendar && { calendar: [calendar, 10 * MIN] }), ...(on.media && { screen: [screen, 10 * MIN] }) };
async function refresh(name) {
  const [fn, every] = parts[name], s = (state[name] ??= { data: null, ok: 0, tried: 0 });
  if (Date.now() - s.tried < (s.failed ? 2 * MIN : every)) return;
  s.tried = Date.now();
  try { s.data = await fn(); s.ok = Date.now(); s.failed = false; }
  catch (e) { s.failed = true; console.error(new Date().toISOString(), name, "failed:", /^HTTP \d+$/.test(e.message) ? e.message : e.name); }
}
if (process.argv[1] === import.meta.filename) http.createServer(async (req, res) => {
  if (HOSTS.includes(req.headers.origin)) res.setHeader("Access-Control-Allow-Origin", req.headers.origin);
  res.setHeader("Vary", "Origin"); res.setHeader("Cache-Control", "no-store");
  const p = req.method === "GET" && req.url.match(/^\/poster\/(radarr|sonarr|plex)\/(\d{1,7})$/);
  if (p) {
    try { const b = await poster(p[1], p[2]); res.setHeader("Content-Type", "image/jpeg"); res.setHeader("Cache-Control", "max-age=86400"); return res.end(b); }
    catch { res.statusCode = 404; return res.end(); }
  }
  if (req.method !== "GET" || req.url !== "/today.json") { res.statusCode = 404; return res.end(); }
  const all = Promise.all(Object.keys(parts).map(refresh)); if (Object.keys(parts).some((k) => !state[k]?.data && !state[k]?.failed)) await all; // later on, answer at once and refresh behind the scenes
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(Object.fromEntries(Object.entries(state).map(([k, s]) => [k, { data: s.data, ok: s.ok, failed: !!s.failed }]))));
}).listen(3011, () => console.log("today service ready, calendars:", LINKS.length));
