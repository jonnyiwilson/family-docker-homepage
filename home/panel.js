// The header, Overview, Family, Entertainment, Smart home, appliance costs and TV mode.
// Looks are in config/custom.css.
(() => {
  // Names, rooms and shortcuts come from site/site.json. Calendar entries containing "hideEvents" words never show here.
  const SITE = window.__site || {}, NAME = SITE.name || "Home", ON = SITE.features || {}, ADDR = SITE.addresses || {};
  const HIDE = SITE.hideEvents?.length ? new RegExp(SITE.hideEvents.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "i") : /(?!)/;
  const QUICK = SITE.quick || [], ROOMS = (SITE.rooms || []).map((r) => [r.name, r.lights || {}, r.tv]);
  const COLOURS = ["#5aa2f5", "#4cc38a", "#f3c969", "#f08bb4", "#a78bfa", "#4fd1c5"];
  const H = location.hostname, HOME = `http://${H}:3013/`, TODAY = `http://${H}:3011/`, ENERGY = `http://${H}:3010/energy.json`, DAY = 864e5, root = document.documentElement;
  const el = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids.filter((k) => k != null && k !== false)); return n; };
  const P = {
    sun: "M8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4", moon: "M12 3a6 6 0 0 0 9 9a9 9 0 1 1-9-9z",
    partly: "M12 2v2M4.9 4.9l1.4 1.4M20 12h2M19.1 4.9l-1.4 1.4M15.9 12.7a4 4 0 0 0-5.9-4.1M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6z", cloud: "M17.5 19H9a7 7 0 1 1 6.7-9h1.8a4.5 4.5 0 1 1 0 9z",
    rain: "M4 14.9A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 2.5 8.2M16 14v6M8 14v6M12 16v6", snow: "M4 14.9A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 2.5 8.2M8 15h.01M8 19h.01M12 17h.01M12 21h.01M16 15h.01M16 19h.01",
    fog: "M4 14.9A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 2.5 8.2M16 17H7M17 21H9", storm: "M6 16.3A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 .5 9M13 12l-3 5h4l-3 5",
    bulb: "M15 14c.2-1 .7-1.7 1.5-2.5A5 5 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5M9 18h6M10 22h4", tv: "M4 7h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zM17 2l-5 5-5-5",
    home: "M3 10l9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 22V12h6v10", washer: "M5 2h14a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM7 13a5 5 0 1 0 10 0a5 5 0 1 0-10 0M7 6h.01",
    flame: "M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1.1-2.1-.2-4 2-6 .5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.2.4-2.3 1-3a2.5 2.5 0 0 0 2.5 2.5z", dumbbell: "M6 5v14M3 8v8M18 5v14M21 8v8M6 12h12",
  };
  const icon = (k) => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), p = document.createElementNS(s.namespaceURI, "path"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("class", "ic"); s.setAttribute("aria-hidden", "true"); p.setAttribute("d", P[k]); s.append(p); return s; };
  const sky = (c, day = true) => c === 0 ? [day ? "sun" : "moon", "Clear"] : c <= 2 ? [day ? "partly" : "cloud", "Partly cloudy"] : c === 3 ? ["cloud", "Cloudy"] : c <= 48 ? ["fog", "Fog"] : c <= 57 ? ["rain", "Drizzle"] : c <= 67 ? ["rain", "Rain"] : c <= 77 ? ["snow", "Snow"] : c <= 82 ? ["rain", "Showers"] : c <= 86 ? ["snow", "Snow showers"] : ["storm", "Thunderstorms"];
  const hm = (t) => new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }), mid = (t) => new Date(t).setHours(0, 0, 0, 0);
  const dm = (t) => new Date(t).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }), away = (t) => Math.round((mid(t) - mid(Date.now())) / DAY);
  const dayName = (t) => { const n = away(t); return n === 0 ? "Today" : n === 1 ? "Tomorrow" : n === -1 ? "Yesterday" : dm(t); };
  const gbp = (v) => (v == null ? "–" : "£" + v.toFixed(2)), hrs = (h) => (h < 1 ? Math.round(h * 60) + " min" : h < 10 ? h.toFixed(1) + " hours" : Math.round(h) + " hours"), watts = (w) => (w >= 1000 ? (w / 1000).toFixed(1) + " kW" : Math.round(w) + " W");
  const view = () => root.dataset.view, go = (v) => () => { location.hash = v; };
  const more = (text, v) => { const b = el("button", "more", text + " ›"); b.type = "button"; b.onclick = go(v); return b; };
  const h2 = (text, ...x) => el("h2", "", text, ...x);
  const D = { home: null, today: null, energy: null };
  // Redraw a card only when what it shows has changed, so nothing jumps while you're using it.
  const last = new WeakMap(), show = (box, sig, make) => { const s = JSON.stringify(sig); if (last.get(box) === s) return; box.replaceChildren(...[make()].flat().filter(Boolean)); last.set(box, s); };
  const events = (list) => (list || []).filter((e) => (e.end > Date.now() || e.start >= Date.now()) && !HIDE.test(e.title)), at = (e) => Math.max(e.start, mid(Date.now()));
  const colour = (name) => COLOURS[Math.max(0, (D.today?.calendar?.data?.calendars || []).indexOf(name)) % COLOURS.length];

  // ---- header
  const clock = el("div", "clock"), date = el("div", "dim"), pillText = el("span", "", "Checking…"), pill = el("button", "pill", el("i"), pillText); pill.type = "button"; pill.onclick = go("server");
  const head = el("header", "", el("div", "logo", icon("home")), el("div", "", el("h1", "", NAME), date), el("div", "end", clock, pill)); head.id = "wh-head";
  const RANK = { offline: 3, degraded: 2, unknown: 1, healthy: 0 }, WORD = { healthy: "Healthy", degraded: "Needs a look", offline: "Offline", unknown: "Unknown" };
  function health() {
    const h = D.home?.health, d = h && !h.failed ? h.data : null, checking = !D.home;
    const list = d ? [...d.servers, ...d.apps.filter((a) => !d.servers.some((s) => s.app === a.name)), ...d.other, ...(d.wan === false ? [{ name: "Internet", state: "offline", note: "The connection is down" }] : [])].filter((a) => a.state !== "healthy").sort((a, b) => RANK[b.state] - RANK[a.state]) : [];
    const state = !d ? "unknown" : list[0]?.state || "healthy", say = (a) => `${a.name}: ${a.note || a.notes?.join(", ") || WORD[a.state]}`;
    const text = checking ? "Checking…" : !d ? "Status unknown" : !list.length ? "Everything's working" : list.length > 1 ? `${list.length} things need a look` : `${list[0].name} ${{ offline: "is offline", degraded: "needs a look", unknown: "can't be checked" }[state]}`;
    if (pill.className !== "pill " + state) pill.className = "pill " + state; if (pillText.textContent !== text) pillText.textContent = text; pill.title = list.map(say).join("\n"); pill.setAttribute("aria-label", `${text}. Open the Server page`);
    return { d, list, state, say, checking };
  }

  // While loading, draw the real layout with made-up blanks, so nothing moves when the figures arrive.
  const skel = (box, on) => { box.classList.toggle("skel", on); box.setAttribute("aria-busy", String(on)); if (on) for (const k of box.children) if (k.tagName !== "H2") k.setAttribute("aria-hidden", "true"); };
  const blank = (n, f) => Array.from({ length: n }, (_, i) => f(i));

  // ---- shared pieces
  const lightSets = [], wait = new Map();
  function lights(extra) {
    const box = el("div", "rooms"), msg = el("div", "dim sm"), set = []; msg.setAttribute("role", "status");
    for (const [room, ids, hasTv] of ROOMS) {
      const r = el("div", "", el("h3", "", room));
      for (const id in ids) {
        const state = el("span", "dim sm"), b = el("button", "sw", icon("bulb"), el("span", "", el("b", "", ids[id]), state), el("span", "tg")); b.type = "button"; b.disabled = true; state.textContent = "Loading…";
        const draw = () => {
          const x = D.home?.lights?.data?.find((l) => l.id === id), w = wait.get(id), na = !x || x.on == null; b.disabled = na; b.classList.toggle("na", na);
          b.setAttribute("aria-pressed", String(w ?? x?.on === true)); b.setAttribute("aria-busy", String(w != null)); b.setAttribute("aria-label", `${room} ${ids[id]}`); state.textContent = w != null ? (w ? "Turning on…" : "Turning off…") : na ? "Unavailable" : x.on ? "On" : "Off";
        };
        b.onclick = async () => {
          const x = D.home?.lights?.data?.find((l) => l.id === id); if (!x || x.on == null || wait.has(id)) return;
          const to = !x.on; wait.set(id, to); msg.textContent = ""; drawLights(); let ok = false;
          try { ok = (await fetch(HOME + "light", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, on: to }) })).ok; } catch {}
          wait.delete(id); const y = D.home.lights.data.find((l) => l.id === id); if (ok && y) y.on = to; else msg.textContent = `${room} ${ids[id].toLowerCase()} didn't respond. It may be switched off at the wall.`; drawLights();
        };
        set.push(draw); r.append(b);
      }
      if (hasTv && extra) r.append(extra); box.append(r);
    }
    lightSets.push(set); return [box, msg];
  }
  const drawLights = () => lightSets.flat().forEach((f) => f());
  function playing(empty) {
    const p = D.home?.playing; if (!p?.data) return el("div", "dim", p?.failed ? "Plex isn't answering right now" : "Loading…");
    if (!p.data.length) return el("div", "dim", empty);
    return p.data.slice(0, 4).map((x) => {
      const pic = el("div", "pic"), i = el("i"); if (x.art) { const im = el("img"); im.alt = ""; im.onerror = () => im.remove(); im.src = HOME + "art/" + x.id; pic.append(im); }
      i.style.width = (x.len ? Math.min(100, (100 * x.at) / x.len) : 0) + "%";
      return el("div", "np", pic, el("div", "tx", el("b", "", x.title), x.note && el("div", "", x.note), el("div", "dim sm", [x.who, x.where, x.state === "paused" ? "paused" : x.len ? `ends about ${hm(Date.now() + x.len - x.at)}` : ""].filter(Boolean).join(" · ")), el("div", "pb", i)));
    });
  }
  // The date sits right beside the event, so there's no gap to read across on a wide screen.
  const span = (e) => { const last = e.allDay ? e.end - 1 : e.end; return away(last) > away(at(e)) ? `until ${dayName(last)}` : ""; };
  const times = (e) => (e.allDay || e.start < mid(Date.now()) ? "" : hm(e.start) + (e.end > e.start && away(e.end) === away(e.start) ? ` to ${hm(e.end)}` : ""));
  const evLine = (e) => { const c = el("i"), more = [times(e), span(e), e.cal].filter(Boolean).join(" · "); c.style.background = colour(e.cal || e.from); return el("div", "ev", c, el("div", "", el("b", "", e.title), more && el("span", "dim sm", more))); };
  const evRow = (e) => el("div", "day", el("div", "when", el("b", "", dayName(at(e)))), evLine(e));
  function days(list) { // one date, then everything on it
    const g = new Map(); for (const e of list) { const k = mid(at(e)); g.set(k, [...(g.get(k) || []), e]); }
    return [...g].map(([k, v]) => { const n = away(k); return el("div", "day", el("div", "when", el("b", "", dayName(k)), el("span", "dim sm", n < 2 ? dm(k) : `in ${n} days`)), el("div", "", ...v.map(evLine))); });
  }
  function poster(x, badge) {
    const plex = x.plex && D.today?.screen?.data?.machine && link("Plex"), box = el(plex ? "a" : "div", "po"), art = el("div", "art", el("span", "sm", x.title)), note = x.note + (x.more ? ` +${x.more} more` : "") + (x.missing ? " · not in Plex" : "");
    if (x.img) { const im = el("img"); im.alt = ""; im.loading = "lazy"; im.onerror = () => im.remove(); im.src = TODAY + "poster/" + x.img; art.append(im); }
    if (badge) art.append(el("em", "", badge));
    if (plex) { box.href = `${plex.href.replace(/\/(index\.html.*)?$/, "")}/index.html#!/server/${D.today.screen.data.machine}/details?key=${encodeURIComponent("/library/metadata/" + x.plex)}`; box.target = "_blank"; box.rel = "noreferrer"; box.setAttribute("aria-label", `${x.title}, ${note}. Open in Plex`); }
    box.append(art, el("div", "nm", x.title), el("div", "dim sm", note)); return box;
  }
  // At home, use the home address so shortcuts work on devices without Tailscale.
  function link(name) {
    const a = [...document.querySelectorAll("#layout-groups .service")].find((s) => s.dataset.name === name)?.querySelector("a"); if (!a) return null;
    const u = new URL(a.href); if (H === ADDR.home && u.hostname === ADDR.away) u.hostname = H; return { href: u.href, img: a.closest(".service").querySelector("img")?.src };
  }

  // ---- Overview
  const page = (id) => { const p = el("div", "wh"); p.id = id; return p; }, card = (cls = "") => el("section", "card " + cls);
  const O = page("wh-overview"), oW = card("s5"), oC = card("s7"), oA = el("nav", "bare"), oL = card("s7"), oE = card("s5"), oF = card(), oH = el("div", "bare dim sm foot"); oA.setAttribute("aria-label", "Quick access");
  oL.append(h2("Home controls", more("Smart home", "home")), ...lights()); O.append(oW, oC, oA, oL, oE, oF, oH);
  // Leave out cards for things that aren't set up, and let their neighbour fill the row.
  for (const [a, onA, b, onB] of [[oW, ON.weather, oC, ON.calendar], [oL, ON.lights, oE, ON.energy], [oF, ON.media, oF, ON.media]]) { a.hidden = !onA; b.hidden = !onB; if (!onA !== !onB) (onA ? a : b).className = "card"; }
  const W0 = { now: { t: 10, feels: 10, code: 3, day: true }, days: blank(5, (i) => ({ t: Date.now() / 1000 + i * 86400, code: 3, hi: 10, lo: 5 })), rain: [], hours: blank(14, (i) => [Date.now() / 1000 + i * 3600 + 60, 10, 10]) };
  const E0 = blank(5, (i) => ({ title: "Loading event", start: Date.now() + (i + 2) * DAY, end: Date.now() + (i + 2) * DAY, allDay: true, cal: "Calendar" })), P0 = blank(12, () => ({ title: "Loading a longer film title", note: "Film" }));
  function overview() {
    const T = D.today, c = T?.calendar, s = T?.screen?.data, e = D.energy, plex = link("Plex")?.href;
    if (ON.weather) show(oW, [T?.weather, new Date().getHours(), mid(Date.now()), !T], () => {
      const w = T ? T.weather?.data : W0; skel(oW, !T);
      if (!w) return [h2("Weather"), el("div", "dim", "Forecast unavailable right now")];
      const [ic, text] = sky(w.now.code, w.now.day), days = w.days.filter((d) => mid(d.t * 1000) >= mid(Date.now())).slice(0, 5), t = Date.now() / 1000, wet = w.rain.find(([x, r]) => x > t - 3600 && x < t + 43200 && r >= 50);
      const wk = el("div", "wd", ...days.map((d) => { const [i, n] = sky(d.code >= 51 && (d.rain ?? 100) < 25 ? 3 : d.code), v = icon(i); // cloudy rather than rainy when rain is unlikely
        const k = el("div", "sm", el("div", "dim", away(d.t * 1000) ? new Date(d.t * 1000).toLocaleDateString("en-GB", { weekday: "short" }) : "Today"), v, el("div", "", `${Math.round(d.hi)}°`), el("div", "dim", `${Math.round(d.lo)}°`)); k.title = `${n}, ${d.rain ?? 0}% chance of rain`; return k; }));
      return [h2("Weather"), el("div", "wnow", icon(ic), el("div", "big", `${Math.round(w.now.t)}°`), el("div", "", el("div", "", text), el("div", "dim sm", `Feels like ${Math.round(w.now.feels)}°`), el("div", "dim sm", wet ? (wet[0] <= t ? "Rain likely now" : "Rain likely from " + hm(wet[0] * 1000)) : "Rain unlikely for 12 hours"))), wk,
        el("div", "hr sm", ...w.hours.filter(([x]) => x > t).slice(0, 12).filter((_, i) => i % 2 === 0).map(([x, deg, r]) => el("div", "", el("div", "dim", hm(x * 1000)), el("div", "", `${Math.round(deg)}°`), el("div", "dim", `${r ?? 0}%`, el("span", "rn", " rain"))))), T?.weather.failed && el("div", "dim sm", "Showing an older forecast")];
    });
    const L = T ? events(c?.data?.upcoming).slice(0, 5) : E0;
    if (ON.calendar) show(oC, [T ? L : 0, c?.failed, !T, away(Date.now())], () => { skel(oC, !T); return [h2("Family calendar", more("Full calendar", "family")), ...(L.length ? L.map(evRow) : [el("div", "dim", !c?.data ? "Calendars unavailable right now" : "Nothing planned in the next 30 days")]), c?.failed && c.data && el("div", "dim sm", "Showing older calendar details")]; });
    const q = QUICK.map(([n, t]) => [n, t, link(n)]).filter((x) => x[2]), apps = q.length || document.querySelector("#layout-groups .service");
    show(oA, [q, !apps], () => { skel(oA, !apps); return el("div", "apps", ...(apps ? q : QUICK).map(([n, t, l]) => { const a = el(l ? "a" : "div", "app"), im = l?.img && el("img"); if (im) { im.src = l.img; im.alt = ""; } if (l) { a.href = l.href; a.target = "_blank"; a.rel = "noreferrer"; } a.append(im || icon(l ? "dumbbell" : "home"), el("div", "", el("b", "", t), el("span", "dim sm", n))); return a; })); });
    if (ON.energy) show(oE, [e?.elec, e?.gas, e?.month, e && Date.now() / 1000 - e.demand?.t < 1800 ? e.demand : 0, !e], () => { skel(oE, !e); return e?.failed ? [h2("Energy today", more("History", "energy")), el("div", "dim", "Energy figures unavailable right now")] : energyCard(e || { elec: { cost: 1 }, gas: { cost: 1 }, month: { elec: 50, gas: 50 }, demand: { v: 100, t: Date.now() / 1000 } }); });
    if (ON.media) show(oF, [s?.added?.slice(0, 12), !T, plex], () => { skel(oF, !T); return [h2("Just added to Films & TV", more("Entertainment", "entertainment")), !T || s?.added?.length ? el("div", "ps one", ...(T ? s.added.slice(0, 12) : P0).map((x) => poster(x))) : el("div", "dim", s ? "Nothing new yet" : "Unavailable right now")]; }); trim();
    const { d, list, state, say, checking } = health(), n = d?.servers;
    show(oH, [checking, state, list, n?.map((x) => [x.state, x.apps?.healthy, x.disks.map((k) => Math.round((100 * k.used) / k.total))])], () => [el("span", "", checking ? "Checking your servers…" : list.length ? list.slice(0, 3).map(say).join(". ") : state === "healthy" ? `Both servers healthy, all ${n[0].apps.total} apps running`.replace("Both servers", n.length > 1 ? "Both servers" : "Server") : "Server status unknown"), ...(n || []).map((x) => x.disks[0]?.total && el("span", "", `${x.name} ${Math.round((100 * x.disks[0].used) / x.disks[0].total)}% full`)), d?.wan && el("span", "", "Internet connected"), more("Server", "server")]);
  }

  // ---- Server: one matching card for each machine, then the apps
  const V = page("wh-server"), vC = [card("s6"), card("s6")]; V.append(...vC);
  const long = (s) => { const d = Math.floor(s / 86400); return d > 1 ? `${d} days` : `${Math.round(s / 3600)} hours`; }, bytes = (b) => (b >= 1e12 ? (b / 1e12).toFixed(2) + " TB" : b >= 1e10 ? Math.round(b / 1e9) + " GB" : (b / 1e9).toFixed(1) + " GB");
  const badge = (state) => el("span", "st " + state, WORD[state]);
  function meter(name, part, text) { const w = Math.max(0, Math.min(100, Math.round(100 * part))), i = el("i"), b = el("div", "mb", i), r = el("div", "mt", el("div", "", el("span", "dim", name), el("span", "", text)), b); i.style.width = w + "%"; if (w >= 90) i.className = "hot"; b.setAttribute("role", "img"); b.setAttribute("aria-label", `${name} ${w}%`); return r; }
  const S0 = (name, disks) => ({ name, about: "Loading", state: "unknown", cpu: 1, mem: { used: 1, total: 2 }, uptime: 1e6, disks: blank(disks, () => ({ name: "Storage", used: 1, total: 2 })), notes: [], apps: { total: 1, healthy: 1 } });
  function serverPage() {
    const { d, checking } = health(), list = d?.servers || (checking ? [S0("Server", 2), S0("NAS", 2)] : []);
    vC.forEach((box, i) => { const x = list[i]; box.hidden = !x && !(i === 0 && !d); if (box.hidden) return;
      show(box, [checking, x], () => { skel(box, checking); if (!x) return [h2("Servers", badge("unknown")), el("div", "dim", "Their status can't be read right now")];
        const l = x.app && link(x.app), open = l && el("a", "more", "Open settings ›"); if (open) { open.href = l.href; open.target = "_blank"; open.rel = "noreferrer"; }
        const facts = [x.apps?.total != null && (x.apps.healthy === x.apps.total ? `All ${x.apps.total} apps running` : `${x.apps.healthy} of ${x.apps.total} apps running properly`), x.temp != null && `${Math.round(x.temp)}°C`, x.uptime && `On for ${long(x.uptime)}`].filter(Boolean).join(" · ");
        return [h2(x.name, badge(x.state), open), el("div", "dim sm", x.about), x.notes.length ? el("div", "warn", x.notes.join(". ")) : null, el("div", "ms", x.cpu != null && meter("Processor", x.cpu / 100, Math.round(x.cpu) + "%"), x.mem && meter("Memory", x.mem.used / x.mem.total, `${bytes(x.mem.used)} of ${bytes(x.mem.total)}`), ...x.disks.filter((k) => k.total).map((k) => meter(k.name, k.used / k.total, `${bytes(k.total - k.used)} free`))), el("div", "dim sm", facts), x.tip && el("div", "dim sm", x.tip)]; }); });
    marks(d, checking);
  }
  // Put a worded status on each app card, as a coloured dot alone can't tell you what's wrong.
  function marks(d = D.home?.health?.failed ? null : D.home?.health?.data, checking = !D.home) {
    for (const li of document.querySelectorAll("#layout-groups li.service")) { const a = d?.apps.find((x) => x.name === li.dataset.name), s = a?.state || "unknown", w = checking ? "Checking" : a ? a.note || WORD[s] : WORD.unknown; if (li.dataset.state !== s) li.dataset.state = s; if (li.dataset.word !== w) li.dataset.word = w; const ic = li.querySelector("a.service-icon"); if (ic && ic.tabIndex !== -1) { ic.tabIndex = -1; ic.setAttribute("aria-hidden", "true"); } }
  }
  function energyCard(e) {
    const a = e.elec.cost, g = e.gas.cost, sum = a == null && g == null ? null : (a ?? 0) + (g ?? 0), k = (c) => { const i = el("span", "k"); i.style.background = c; return i; }, live = e.demand && Date.now() / 1000 - e.demand.t < 1800;
    const bar = el("div", "eb"); if (sum) [[a, "#338ced"], [g, "#e76624"]].forEach(([v, c]) => { const i = el("i"); i.style.cssText = `width:${(100 * (v ?? 0)) / sum}%;background:${c}`; bar.append(i); });
    return [h2("Energy today", more("History", "energy")), el("div", "big", gbp(sum)), bar,
      el("div", "split", el("div", "", el("div", "dim sm", k("#338ced"), "Electricity"), el("div", "mid", gbp(a))), el("div", "", el("div", "dim sm", k("#e76624"), "Gas"), el("div", "mid", gbp(g))), el("div", "", el("div", "dim sm", "Using now"), el("div", "mid", live ? watts(e.demand.v) : "–")), e.month && el("div", "", el("div", "dim sm", "This month"), el("div", "mid", gbp(e.month.elec + e.month.gas)))),
      el("div", "dim sm", el("br"), live ? `Includes standing charges. Updated ${hm(e.demand.t * 1000)}` : e.demand ? `Last reading ${dayName(e.demand.t * 1000)} ${hm(e.demand.t * 1000)}` : "No readings")];
  }

  // ---- Family
  const F = page("wh-family"), fA = card("s8"), fK = [], fSide = el("div", "bare s4"); fSide.style.cssText = "display:grid;gap:1rem"; F.append(fA, fSide);
  let off = new Set(); try { off = new Set(JSON.parse(localStorage.whCalendarsOff || "[]")); } catch {}
  function family() {
    const c = D.today?.calendar, names = c?.data?.calendars || [], all = events(c?.data?.upcoming), L = all.filter((e) => !off.has(e.cal));
    show(fA, [L, names, [...off], !c, c?.failed, mid(Date.now())], () => {
      skel(fA, !D.today); if (!D.today) return [h2("Family calendar"), el("div", "chips", ...blank(5, () => el("span", "chip", el("b", "", "Calendar")))), ...E0.map(evRow)];
      if (!c?.data) return [h2("Family calendar"), el("div", "dim", "Calendars unavailable right now")];
      const chips = el("div", "chips", ...names.map((n) => { const k = el("span", "k"); k.style.background = colour(n); const b = el("button", "chip", k, n); b.type = "button"; b.setAttribute("aria-pressed", String(!off.has(n))); b.onclick = () => { off.has(n) ? off.delete(n) : off.add(n); try { localStorage.whCalendarsOff = JSON.stringify([...off]); } catch {} family(); [...fA.querySelectorAll(".chip")].find((x) => x.textContent === n)?.focus(); }; return b; }));
      const n = (e) => away(at(e)), none = (label, k) => el("div", "day", el("div", "when", el("b", "", label), el("span", "dim sm", dm(Date.now() + k * DAY))), el("div", "dim", "Nothing planned")), part = (title, list) => (list.length ? [title && el("h3", "", title), ...days(list)] : []);
      const now = L.filter((e) => n(e) <= 0), next = L.filter((e) => n(e) === 1);
      return [h2("Family calendar"), chips, el("div", "cal", el("div", "", el("h3", "", "Now and next"), ...(now.length ? days(now) : [none("Today", 0)]), ...(next.length ? days(next) : [none("Tomorrow", 1)]), ...part("This week", L.filter((e) => n(e) > 1 && n(e) < 7))), el("div", "", ...part("Later", L.filter((e) => n(e) >= 7)))), el("div", "dim sm", (c.failed || c.data.broken ? "Some calendars couldn't refresh. " : "") + "Shows the next 30 days.")];
    });
    const kids = c?.data?.family || [];
    show(fSide, [kids, mid(Date.now()), !D.today], () => (!D.today ? blank(2, () => { const x = card(); x.append(h2("Loading"), ...E0.slice(0, 3).map(evRow)); skel(x, true); return x; }) : kids.map((k) => { const v = events(k.events).slice(0, 8), x = card(); x.append(h2(k.name), ...(v.length ? v.map((e) => evRow({ ...e, cal: "", from: e.cal })) : [el("div", "dim", "Nothing in the next 60 days")])); return x; })));
  }

  // ---- Entertainment
  const E = page("wh-ent"), eP = card(), eA = card(), eN = card(), FILTERS = [["all", "Everything"], ["family", "Family"], ["kids", "Children"]]; E.append(eP, eA, eN);
  let pick = "all"; try { if (FILTERS.some(([k]) => k === localStorage.whFilter)) pick = localStorage.whFilter; } catch {}
  function ent() {
    const s = D.today?.screen, d = s?.data, plex = link("Plex"), p = D.home?.playing;
    show(eP, [p, plex], () => { const a = el("a", "btn more", icon("tv"), "Open Plex"); a.style.cssText = "margin-left:auto;color:#fff;background:#1f5fae"; if (plex) { a.href = plex.href; a.target = "_blank"; a.rel = "noreferrer"; } return [h2("Now playing", plex && a), playing("Nothing playing right now")].flat(); });
    const wait = !D.today, none = "Unavailable right now", canFilter = !!(d?.family && d?.kids), f = canFilter ? pick : "all", now = f === "all" ? d?.added : d?.[f];
    show(eA, [now, wait, f, canFilter, plex?.href], () => { skel(eA, wait);
      const chips = el("div", "chips", ...FILTERS.map(([k, t]) => { const b = el("button", "chip", t); b.type = "button"; b.dataset.k = k; b.setAttribute("aria-pressed", String(f === k)); b.onclick = () => { pick = k; try { localStorage.whFilter = k; } catch {} ent(); eA.querySelector(`[data-k=${k}]`)?.focus(); }; return b; })); chips.setAttribute("role", "group"); chips.setAttribute("aria-label", "Who's watching?");
      return [h2("Ready to watch"), (canFilter || wait) && chips, f !== "all" && el("div", "dim sm hint", f === "kids" ? "From your children's libraries, plus anything rated U." : "Rated U or PG, plus your children's libraries."), wait || now?.length ? el("div", "ps", ...(now || P0).map((x) => poster(x, wait ? "" : dayName(x.t)))) : el("div", "dim", d ? "Nothing here yet" : none)]; });
    const soon = d?.next?.filter((x) => !x.have && (f === "all" || x[f]));
    show(eN, [soon, wait, f, mid(Date.now())], () => { skel(eN, wait); return [h2("Coming soon"), wait || soon?.length ? el("div", "ps", ...(soon || P0.slice(0, 6)).map((x) => poster(x, wait ? "" : dayName(x.t)))) : el("div", "dim", d ? (f === "all" ? "Nothing new due in the next 60 days" : "Nothing due in the next 60 days with a matching age rating") : none)]; });
  }

  // ---- Smart home
  const S = page("wh-home"), sL = card("s8"), sA = card("s4"), sP = card("s4"), cast = el("button", "sw", icon("tv"), el("span", "", el("b", "", "Show on TV"), el("span", "dim sm", "Turns the TV on"))), tvMsg = el("div", "dim sm"); cast.type = "button"; tvMsg.setAttribute("role", "status");
  cast.onclick = async () => {
    if (cast.disabled) return; cast.disabled = true; tvMsg.textContent = "Waking the TV and opening the dashboard. This can take a minute.";
    try { const r = await fetch(HOME + "tv", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }); if (r.status === 409) tvMsg.textContent = "Already working on it."; else { if (!r.ok) throw 0; const s = await r.json(); tvMsg.textContent = s.browser ? "It's on the TV now." : s.on ? "The TV is on, but I can't tell if the page opened." : "The TV didn't wake up."; } } catch { tvMsg.textContent = "Couldn't reach the TV."; }
    cast.disabled = false;
  };
  const side = el("div", "bare s4"); side.style.cssText = "display:grid;gap:1rem"; side.append(sA, sP); sA.className = sP.className = "card";
  sL.append(h2("Rooms"), ...lights(SITE.tv && el("div", "", cast, tvMsg))); S.append(sL, side);
  sA.hidden = !SITE.washer; sP.hidden = !ON.media;
  function smart() {
    const w = D.energy?.washer, on = D.home?.costs?.data?.heaterOn, run = w?.w && w.w.v >= 10;
    show(sA, [w, on, D.home?.costs?.failed, Math.floor(Date.now() / 6e5)], () => [h2("Appliances"),
      el("div", "np", icon("washer"), el("div", "tx", el("b", "", "Washer dryer"), el("div", "dim sm", !w?.w ? "No reading" : run ? `Running, using ${watts(w.w.v)}` : `Not running. ${(w.kwh ?? 0).toFixed(1)} kWh today`))),
      el("div", "np", icon("flame"), el("div", "tx", el("b", "", "Heater"), el("div", "dim sm", !D.home?.costs?.data ? "Unknown" : on ? `Looks on, for about ${hrs((Date.now() / 1000 - on) / 3600)}` : "Looks off"), el("div", "dim sm", "Estimated from your whole-house power")))]);
    show(sP, D.home?.playing, () => [h2("Playing on Plex"), playing("Nothing playing right now")].flat());
  }

  // ---- heater and washer costs, on the Energy page
  const run = el("section", "dv energy"); run.id = "runcosts";
  function costs() {
    const C = D.home?.costs?.data;
    show(run, [C, D.home?.costs?.failed], () => {
      if (!C) return [el("h2", "", "Appliance costs"), el("div", "dim", D.home?.costs?.failed ? "Unavailable right now" : "Loading…")];
      const table = (heads, rows) => { const t = el("table", "", el("tr", "", ...heads.map((x) => el("th", "", x))), ...rows.map((r) => el("tr", "", ...r.map((c) => el("td", "", c))))); return Object.assign(el("div", "scroll", t), { tabIndex: 0, role: "region", ariaLabel: heads.join(", ") }); };
      const now = Date.now() / 1000, len = (r) => ((r.to ?? now) - r.from) / 3600, when = (r) => `${dm(r.from * 1000)}, ${hm(r.from * 1000)}`, m0 = C.heaterFrom && new Date(C.heaterFrom * 1000).toLocaleDateString("en-CA").slice(0, 7);
      return [el("h2", "", "Appliance costs"), el("div", "dim", "These leave out standing charges, so they won't add up to your daily total. The heater is worked out from the pattern in your whole-house power, so other appliances can sometimes look like it."),
        el("div", "two", el("div", "", el("h3", "", "Heater (estimate)"), C.heater.length ? table(["Started", "Ran for", "Cost"], C.heater.slice(0, 8).map((r) => [when(r), hrs(len(r)) + (r.to ? "" : ", still on"), gbp(len(r) * C.perHour)])) : el("div", "dim", "No runs seen yet")), el("div", "", el("h3", "", "Washer dryer"), C.washer.length ? table(["Started", "Ran for", "Cost"], C.washer.slice(0, 8).map((r) => [when(r), hrs(len(r)), gbp(r.cost)])) : el("div", "dim", "No washes seen yet"))),
        el("h3", "", "By month"), table(["Month", "Washer dryer", "Heater"], [...C.months].reverse().map((m) => [new Date(m.m + "-15").toLocaleDateString("en-GB", { month: "long", year: "numeric" }), gbp(m.washer), m0 && m.m >= m0 ? `${gbp(m.heater)} (${Math.round(m.hours)} hours)` : "not recorded"])),
        C.heaterFrom && el("div", "dim", `Heater records start on ${new Date(C.heaterFrom * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}.`)];
    });
  }

  // ---- TV mode
  const tv = el("section"), t1 = el("div"), t2 = el("div"), t3 = el("div"), clk = el("div", "clk"), tdate = el("div"), foot = el("div"), exit = el("button", "", "Exit"); tv.id = "tv"; tv.setAttribute("aria-label", "TV view"); exit.type = "button"; exit.onclick = go("overview"); foot.style.display = "contents";
  tv.append(el("div", "", clk, tdate), t1, t2, t3, el("div", "full", foot, exit));
  function tick() {
    const n = new Date(), m = n.getMinutes(), long = n.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }); clock.textContent = clk.textContent = hm(n); date.textContent = tdate.textContent = long; if (!document.title.includes(NAME)) document.title = NAME;
    // Nudge everything a little each minute and dim at night, so still images don't mark an OLED screen.
    tv.style.transform = `translate(${((m % 5) - 2) * 4}px,${((Math.floor(m / 5) % 5) - 2) * 4}px)`; tv.classList.toggle("night", n.getHours() >= 22 || n.getHours() < 6);
  }
  function tvDraw() {
    t1.hidden = !ON.weather; t2.hidden = !ON.calendar; t3.hidden = !ON.media;
    const w = D.today?.weather?.data, ev = events(D.today?.calendar?.data?.upcoming).slice(0, 6), en = D.energy;
    if (w) { const [ic, name] = sky(w.now.code, w.now.day), d = w.days.find((x) => !away(x.t * 1000)) || w.days[0]; t1.replaceChildren(el("div", "lbl", "Weather"), el("div", "xl", icon(ic), `${Math.round(w.now.t)}°`), el("div", "", `${name}, ${Math.round(d.lo)}° to ${Math.round(d.hi)}°`), el("div", "dim", `${d.rain ?? 0}% chance of rain`)); } else t1.replaceChildren(el("div", "dim", D.today ? "Weather unavailable" : "Loading…"));
    t2.replaceChildren(el("div", "lbl", "Coming up"), ...(ev.length ? ev.map((e) => el("div", "ev", el("span", "dim", dayName(at(e))), el("span", "", (e.allDay || e.start < mid(Date.now()) ? "" : hm(e.start) + "  ") + e.title))) : [el("div", "dim", D.today ? "Nothing planned" : "Loading…")]));
    t3.replaceChildren(el("div", "lbl", "Now playing"), ...[playing("Nothing playing")].flat());
    const on = (D.home?.lights?.data || []).filter((l) => l.on).map((l) => l.name), bits = [el("span", "brand", icon("home"), NAME)];
    if (en && !en.failed) { const e = en.elec.cost, g = en.gas.cost; bits.push(el("span", "", `Energy today ${e == null && g == null ? "–" : gbp((e ?? 0) + (g ?? 0))}`)); if (en.demand && Date.now() / 1000 - en.demand.t < 1800) bits.push(el("span", "", `Using ${watts(en.demand.v)}`)); }
    if (D.home?.lights?.data) bits.push(el("span", "", on.length > 2 ? `${on.length} lights on` : on.length ? `Lights on: ${on.join(", ")}` : "All lights off"));
    if (D.home?.costs?.data?.heaterOn) bits.push(el("span", "warn", `Heater looks on, ${hrs((Date.now() / 1000 - D.home.costs.data.heaterOn) / 3600)}`));
    foot.replaceChildren(...bits);
  }

  // ---- loading
  const src = { home: [HOME + "home.json", 10000], today: [TODAY + "today.json", 120000], energy: [ENERGY, 60000] }, got = {}; let busy = false;
  const need = { server: ["home"], overview: ["home", "today", "energy"], family: ["home", "today"], entertainment: ["home", "today"], home: ["home", "energy"], energy: ["home"], tv: ["home", "today", "energy"] };
  async function load() {
    if (document.hidden || busy) return; busy = true;
    // Each part draws as soon as it arrives, so a slow one doesn't hold up the rest.
    await Promise.all((need[view()] || ["home"]).filter((k) => k !== "energy" || ON.energy).filter((k) => Date.now() - (got[k] || 0) >= src[k][1] - 500).map(async (k) => { got[k] = Date.now(); try { const r = await fetch(src[k][0]); if (!r.ok) throw 0; D[k] = await r.json(); } catch { got[k] = Date.now() - src[k][1] + 10000; if (k === "home") D.home = { lights: { data: D.home?.lights?.data?.map((l) => ({ ...l, on: null })) }, playing: { failed: true }, costs: { ...D.home?.costs, failed: true }, health: { failed: true } }; else if (k === "today" && !D.today) D.today = {}; else if (k === "energy" && !D.energy) D.energy = { failed: true, elec: {}, gas: {} }; } draw(); }));
    busy = false;
  }
  function draw() { tick(); health(); drawLights(); ({ overview, family, entertainment: ent, home: smart, energy: costs, server: serverPage, tv: tvDraw })[view()]?.(); }
  function place() {
    const w = document.getElementById("information-widgets"); if (!w) return;
    if (!head.isConnected) { w.before(head); for (const p of [V, S, E, F, O]) head.after(p); }
    const e = document.getElementById("energy"); if (e && ON.energy && !run.isConnected) { let x = e; while (x.nextElementSibling?.matches(".dv.energy")) x = x.nextElementSibling; x.after(run); }
    if (!tv.isConnected) document.body.append(tv);
  }
  // On phones the "just added" row shows one line of posters. Keep the hidden ones out of keyboard and screen reader reach.
  const trim = () => { for (const p of oF.querySelectorAll(".ps.one .po")) p.style.visibility = p.offsetTop > p.parentElement.firstChild.offsetTop + 5 ? "hidden" : ""; };
  const start = () => {
    document.querySelector("meta[name=viewport]")?.setAttribute("content", "width=device-width, initial-scale=1"); // Homepage blocks pinch-to-zoom; allow it
    addEventListener("resize", trim); addEventListener("dash-view", () => requestAnimationFrame(trim));
    const i = document.querySelector("link[rel~=icon]") || document.head.appendChild(el("link")); i.rel = "icon"; i.type = "image/svg+xml"; i.href = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="#f3c969"/><path d="M6 11l6-5 6 5v7H6zM10 18v-4h4v4" fill="none" stroke="#1a2233" stroke-width="1.8" stroke-linejoin="round"/></svg>`);
    place(); new MutationObserver(() => { place(); if (view() === "server") marks(); else if (view() === "overview" && (oA.classList.contains("skel") || !oA.childElementCount) && link("Plex")) overview(); }).observe(document.body, { childList: true, subtree: true });
    addEventListener("dash-view", () => { draw(); load(); if (view() === "tv") exit.focus({ preventScroll: true }); });
    addEventListener("keydown", (e) => { if (e.key === "Escape" && view() === "tv") location.hash = "overview"; });
    document.addEventListener("visibilitychange", load); draw(); load(); setInterval(load, 5000); setInterval(tick, 1000);
  };
  if (document.readyState === "complete") start(); else window.addEventListener("load", start);
})();
