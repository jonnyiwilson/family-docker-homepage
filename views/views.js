// Tabs across the top, plus the extra detail shown when one panel is singled out.
(() => {
  const TABS = [["overview", "Overview"], ["family", "Family"], ["entertainment", "Entertainment"], ["home", "Smart home"], ["energy", "Energy"], ["server", "Server"], ["tv", "TV mode"]];
  const SUB = [["server", "System & apps"], ["network", "Network"], ["storage", "Storage"]]; // pages inside Server
  const SITE = window.__site || {}, NEEDS = { family: "calendar", entertainment: "media", home: "lights", energy: "energy", network: "network", storage: "storage" }; // hide pages for things that aren't set up
  for (const L of [TABS, SUB]) for (let i = L.length; i--; ) if (NEEDS[L[i][0]] && SITE.features && !SITE.features[NEEDS[L[i][0]]]) L.splice(i, 1);
  const OLD = { all: "overview", today: "overview", apps: "server" }; // old addresses still work
  const root = document.documentElement, BLUE = "#338ced", ORANGE = "#e76624";
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const btn = (cls, text, fn) => { const b = el("button", cls, text); b.type = "button"; b.onclick = fn; return b; };
  const pad = (n) => String(n).padStart(2, "0"), key = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fmt = (d, o) => d.toLocaleDateString("en-GB", o);
  const css = `
#dash-nav{display:flex;flex-wrap:wrap;gap:.4rem;margin:1rem 2rem 0;font-size:.9rem;color:#efefef}
.dv-b{padding:.35rem .9rem;border-radius:.4rem;background:#1b2433;color:#cbd3de;cursor:pointer}
.dv-b:hover:not(:disabled){background:#2d394b}
.dv-b[aria-pressed=true],.dv-b[aria-current=page]{background:#1f5fae;color:#fff}
.dv-b:disabled{opacity:.35;cursor:default}
:is(#dash-nav,.dv) button:focus-visible{outline:2px solid #84b9f3;outline-offset:2px}
.dv{display:none;margin:1rem 2rem 0;padding:1rem 1.25rem 1.1rem;border-radius:.5rem;background:#1b2433;color:#efefef;font-size:.85rem}
html[data-view=energy] .dv.energy,html[data-view=network] .dv.network,html[data-view=storage] .dv.storage{display:block}
.dv h2{font-size:1.1rem;font-weight:500}
.dv .dim{color:#aab4c2}
.dv .bar{display:flex;flex-wrap:wrap;gap:.4rem;align-items:center;margin:.6rem 0}
.dv .bar .dv-b{background:#263246}
.dv .bar .dv-b[aria-pressed=true]{background:#1f5fae}
.dv .sp{flex:1}
.dv .big{font-size:1.55rem;font-weight:500;line-height:1.3}
.dv .gap{margin-top:1.4rem}
.dv .plot{position:relative;height:210px;margin:.6rem 0 0 3rem;border-bottom:1px solid #46546a}
.dv .gl{position:absolute;left:0;right:0;border-top:1px solid #334055}
.dv .gl span{position:absolute;right:100%;margin-right:.5rem;top:-.6rem;color:#aab4c2;font-size:.72rem;white-space:nowrap}
.dv .cols{position:absolute;inset:0;display:flex;gap:2px}
.dv .cols button{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:2px;cursor:default}
.dv .cols button.go{cursor:pointer}
.dv .cols button:hover,.dv .cols button:focus-visible{background:#ffffff14}
.dv .cols i{display:block;width:100%;max-width:44px}
.dv .cols i:first-child{border-radius:4px 4px 0 0}
.dv .xl{display:flex;gap:2px;margin:.25rem 0 0 3rem;color:#aab4c2;font-size:.72rem}
.dv .xl span{flex:1;min-width:0;text-align:center;white-space:nowrap;overflow:visible;display:flex;justify-content:center}
.dv .sw{display:inline-block;width:10px;height:10px;border-radius:2px;margin:0 .35rem 0 .8rem}
.dv .hm{display:grid;grid-template-columns:4.6rem repeat(24,1fr);gap:2px;margin-top:.5rem;font-size:.72rem}
.dv .hm button.c{height:14px;border-radius:2px;cursor:pointer}
.dv .hm button.c:hover{outline:2px solid #fff}
.dv .hm .l{color:#aab4c2;white-space:nowrap;line-height:14px}
.dv .fr{display:grid;grid-template-columns:minmax(8rem,16rem) 1fr 4.6rem 3rem;gap:.7rem;align-items:center;width:100%;text-align:left;padding:.3rem .4rem;border-radius:.3rem}
.dv button.fr{cursor:pointer}.dv button.fr:hover{background:#263246}
.dv .fr span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dv .fr .n{text-align:right;font-variant-numeric:tabular-nums}
.dv .fr i{display:block;height:10px;border-radius:0 4px 4px 0;background:${BLUE};min-width:2px}
.dv .un{display:grid;grid-template-columns:minmax(8rem,14rem) 1fr 11rem;gap:.7rem;align-items:center;padding:.3rem 0}
.dv .un span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dv .un .n{text-align:right;font-variant-numeric:tabular-nums}
.dv .un .t{display:flex;gap:2px}
.dv .un i{display:block;height:10px}
.dv .un i:last-child{border-radius:0 4px 4px 0}
.dv table{width:100%;font-variant-numeric:tabular-nums;margin-top:.4rem}
.dv td,.dv th{padding:.22rem .8rem .22rem 0;text-align:left;font-weight:400;white-space:nowrap}
.dv .scroll{overflow-x:auto}
.dv .hrs{display:flex;gap:.3rem;overflow-x:auto;padding:.5rem 0}
.dv .hrs div{flex:0 0 3.4rem;text-align:center;line-height:1.6}
.dv .posters{display:flex;flex-wrap:wrap;gap:.9rem;margin-top:.5rem}
.dv .pc{width:7.4rem;font-size:.78rem;line-height:1.35}
.dv .art{position:relative;aspect-ratio:2/3;border-radius:.35rem;overflow:hidden;background:#2d394b;margin-bottom:.35rem;display:flex;align-items:center;justify-content:center;text-align:center;padding:.4rem}
.dv .art img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.dv .nm{font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
@media(max-width:640px){#dash-nav,.dv{margin:1rem 1rem 0}.dv{padding:1rem}.dv .posters{display:grid;grid-template-columns:repeat(3,1fr)}.dv .pc{width:auto;min-width:0}
.dv .fr{grid-template-columns:7rem 1fr 4.2rem;padding:.3rem 0}.dv .fr .p{display:none}.dv .un{grid-template-columns:7rem 1fr 8.6rem}.dv .hm{grid-template-columns:3.4rem repeat(24,1fr);gap:1px}}`;

  // ---- tabs. The choice lives in the address (#energy), so Back and bookmarks work.
  const view = () => { const h = location.hash.slice(1), v = OLD[h] || h; return [...TABS, ...SUB].some(([k]) => k === v) ? v : "overview"; };
  const nav = el("nav"), sub = el("nav"); nav.id = "dash-nav"; sub.id = "dash-sub"; nav.setAttribute("aria-label", "Main menu"); sub.setAttribute("aria-label", "Server pages"); nav.append(el("style", "", css));
  const tab = (into) => ([k, label]) => { const b = btn("dv-b", label, () => { if (k !== view()) location.hash = k; }); b.dataset.k = k; into.append(b); return b; };
  const tabs = TABS.map(tab(nav)), subs = SUB.map(tab(sub));
  const boxes = {}; for (const k of ["energy", "network", "storage"]) { boxes[k] = el("section", "dv wait " + k, "Loading…"); // "wait" holds the space until the figures arrive
    new MutationObserver((_, o) => { boxes[k].classList.remove("wait"); o.disconnect(); }).observe(boxes[k], { childList: true }); }
  function show() {
    const v = view(), server = SUB.some(([k]) => k === v), mark = (b, on) => (on ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
    root.dataset.view = v; root.toggleAttribute("data-server", server); document.title = `${[...SUB, ...TABS].find(([k]) => k === v)[1]} · ${SITE.name || "Home"}`;
    tabs.forEach((b) => mark(b, b.dataset.k === (server ? "server" : v))); subs.forEach((b) => mark(b, b.dataset.k === v));
    nav.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
    ({ energy: loadEnergy, storage: storage, network: network })[v]?.();
    if (document.readyState === "complete") dispatchEvent(new Event("dash-view"));
  }

  // ---- energy history
  let E = null, per = "month", unit = "£", at = new Date();
  async function loadEnergy() {
    if (E && Date.now() - E.got < 10 * 60000) return energy();
    try {
      const r = await fetch(`http://${location.hostname}:3010/history.json`); if (!r.ok) throw 0;
      const j = await r.json(), by = new Map();
      j.hours.forEach(([t, ek, ec, gk, gc]) => { const d = new Date(t * 1000), k = key(d); (by.get(k) || by.set(k, {}).get(k))[d.getHours()] = { ek, ec, gk, gc }; });
      E = { got: Date.now(), by, cost: new Map(j.days.map((d) => [d.d, d])), first: j.days[0].d };
    } catch { if (!E) return boxes.energy.replaceChildren(el("div", "", "Energy history is unavailable right now.")); }
    energy();
  }
  const noon = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
  const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
  function span(p, d) {
    d = noon(d);
    if (p === "day") return [d, plus(d, 1)];
    if (p === "week") { const s = plus(d, -((d.getDay() + 6) % 7)); return [s, plus(s, 7)]; }
    if (p === "month") return [new Date(d.getFullYear(), d.getMonth(), 1, 12), new Date(d.getFullYear(), d.getMonth() + 1, 1, 12)];
    return [new Date(d.getFullYear(), 0, 1, 12), new Date(d.getFullYear() + 1, 0, 1, 12)];
  }
  const step = (p, d, n) => p === "day" ? plus(d, n) : p === "week" ? plus(d, 7 * n) : p === "month" ? new Date(d.getFullYear(), d.getMonth() + n, 1, 12) : new Date(d.getFullYear() + n, 0, 1, 12);
  function dayVal(d) {
    const k = key(d);
    if (unit === "£") { const c = E.cost.get(k); return c && (c.elec != null || c.gas != null) ? [c.elec || 0, c.gas || 0] : null; }
    const h = E.by.get(k); if (!h) return null;
    return Object.values(h).reduce((a, x) => [a[0] + (x.ek || 0), a[1] + (x.gk || 0)], [0, 0]);
  }
  function bars(p, d) {
    const [s, e] = span(p, d), out = [];
    if (p === "day") {
      const h = E.by.get(key(s)) || {};
      for (let i = 0; i < 24; i++) { const x = h[i]; out.push({ name: `${pad(i)}:00–${pad((i + 1) % 24)}:00`, x: i % 3 ? "" : pad(i), v: x ? (unit === "£" ? [x.ec || 0, x.gc || 0] : [x.ek || 0, x.gk || 0]) : null }); }
    } else if (p === "year") {
      for (let m = 0; m < 12; m++) {
        let v = null; const a = new Date(s.getFullYear(), m, 1, 12), b = new Date(s.getFullYear(), m + 1, 1, 12);
        for (let q = a; q < b; q = plus(q, 1)) { const w = dayVal(q); if (w) v = v ? [v[0] + w[0], v[1] + w[1]] : w; }
        out.push({ name: fmt(a, { month: "long", year: "numeric" }), x: fmt(a, { month: "short" }), v, go: v && (() => { per = "month"; at = a; energy(); }) });
      }
    } else for (let q = s, i = 0; q < e; q = plus(q, 1), i++) {
      const v = dayVal(q), dd = q;
      out.push({ name: fmt(q, { weekday: "long", day: "numeric", month: "long" }), x: p === "week" ? fmt(q, { weekday: "short" }) : i % 5 ? "" : String(q.getDate()), v, go: v && (() => { per = "day"; at = dd; energy(); }) });
    }
    return out;
  }
  const val = (v) => (unit === "£" ? "£" + v.toFixed(2) : v.toFixed(v < 10 ? 2 : 1) + " kWh");
  const total = (b) => b.reduce((a, x) => a + (x.v ? x.v[0] + x.v[1] : 0), 0);
  const nice = (v) => { const p = 10 ** Math.floor(Math.log10(v || 1)); return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map((m) => m * p).find((m) => m >= v); };
  function columns(box, list, max, tick, read, idle) {
    const plot = el("div", "plot"), cols = el("div", "cols"), xl = el("div", "xl");
    [0.5, 1].forEach((f) => { const g = el("div", "gl"); g.style.bottom = 100 * f + "%"; g.append(el("span", "", tick(max * f))); plot.append(g); });
    list.forEach((b) => {
      const c = btn(b.go ? "go" : "", null, b.go || null), say = () => (read.textContent = b.text);
      c.setAttribute("aria-label", b.text); c.onpointerenter = say; c.onfocus = say; if (!b.go) c.onclick = say;
      b.parts.forEach(([v, colour]) => { if (v > 0) { const i = el("i"); i.style.height = (100 * v) / max + "%"; i.style.background = colour; c.append(i); } });
      cols.append(c); xl.append(el("span", "", b.x));
    });
    cols.onpointerleave = () => (read.textContent = idle);
    plot.append(cols); box.append(plot, xl);
  }
  function energy() {
    const box = boxes.energy, first = noon(new Date(E.first + "T12:00")), today = noon(new Date()), [s, e] = span(per, at);
    const head = el("div", "bar"), now = today >= s && today < e;
    const label = per === "day" ? fmt(s, { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : per === "week" ? `${fmt(s, { day: "numeric", month: "short" })} – ${fmt(plus(e, -1), { day: "numeric", month: "short", year: "numeric" })}` : per === "month" ? fmt(s, { month: "long", year: "numeric" }) : String(s.getFullYear());
    [["day", "Day"], ["week", "Week"], ["month", "Month"], ["year", "Year"]].forEach(([k, t]) => { const b = btn("dv-b", t, () => { per = k; energy(); }); b.setAttribute("aria-pressed", per === k); head.append(b); });
    head.append(el("span", "sp"));
    ["£", "kWh"].forEach((u) => { const b = btn("dv-b", u, () => { unit = u; energy(); }); b.setAttribute("aria-pressed", unit === u); head.append(b); });
    const mv = el("div", "bar"), back = btn("dv-b", "‹", () => { at = step(per, s, -1); energy(); }), fwd = btn("dv-b", "›", () => { at = step(per, s, 1); if (at > today) at = today; energy(); });
    back.setAttribute("aria-label", "Earlier"); fwd.setAttribute("aria-label", "Later"); back.disabled = s <= first; fwd.disabled = e > today;
    mv.append(back, fwd, el("b", "", label), el("span", "sp"));
    [["Electricity", BLUE], ["Gas", ORANGE]].forEach(([n, c]) => { const w = el("span", "sw"); w.style.background = c; mv.append(w, el("span", "dim", n)); });
    const list = bars(per, at), sum = total(list), n = list.filter((b) => b.v).length, prevAt = step(per, s, -1), prevSpan = span(per, prevAt);
    let note = now ? "so far" : "";
    const gaps = now || per === "year" ? 0 : list.length - n;
    if (gaps && n) note = `${gaps} ${per === "day" ? "hour" : "day"}${gaps > 1 ? "s have" : " has"} no data`;
    // Compare only full periods, so missing days can't pass for savings.
    else if (!now && per !== "year" && prevSpan[0] >= first) {
      const was = bars(per, prevAt), w = total(was);
      if (w > 0 && was.every((b) => b.v)) { const pc = Math.round((100 * (sum - w)) / w); note = pc ? `${Math.abs(pc)}% ${pc > 0 ? "more" : "less"} than the ${per} before` : `same as the ${per} before`; }
    }
    const avg = per === "day" || !n ? "" : ` · ${val(sum / n)} a ${per === "year" ? "month" : "day"} on average`;
    const idle = "Point at or tap a bar for its figures" + (per === "day" ? "" : ". Click to open it"), read = el("div", "dim", idle);
    read.setAttribute("aria-live", "polite");
    box.replaceChildren(el("h2", "", "Energy history"), head, mv, el("div", "big", n ? val(sum) : "No data"), el("div", "dim", (note + avg).replace(/^ · /, "")), read);
    if (n) columns(box, list.map((b) => ({ x: b.x, go: b.go, text: b.v ? `${b.name}: ${val(b.v[0] + b.v[1])} (electricity ${val(b.v[0])}, gas ${val(b.v[1])})` : `${b.name}: no data`, parts: b.v ? [[b.v[1], ORANGE], [b.v[0], BLUE]] : [] })), nice(Math.max(...list.map((b) => (b.v ? b.v[0] + b.v[1] : 0)))), (v) => (unit === "£" ? "£" + v.toFixed(v < 5 ? 2 : 0) : +v.toFixed(1) + " kWh"), read, idle);
    box.append(el("div", "dim", unit === "£" ? (per === "day" ? "Hourly costs leave out standing charges, and the current hour isn't in yet." : "Costs include standing charges.") : "Complete hours only."));
    heat(box, today);
  }
  function heat(box, today) {
    const RAMP = ["#1f2d42", "#0f4a96", "#1b64be", "#338ced", "#84b9f3", "#cce3fd"], days = [];
    for (let i = 27; i >= 0; i--) { const d = plus(today, -i); if (E.by.has(key(d))) days.push(d); }
    const all = days.flatMap((d) => Object.values(E.by.get(key(d))).map((x) => x.ek || 0)).sort((a, b) => a - b), top = all[Math.floor(all.length * 0.97)] || 1;
    const idle = "Brighter means more electricity. Click a square to open that day", read = el("div", "dim", idle), g = el("div", "hm");
    g.append(el("span"));
    for (let h = 0; h < 24; h++) g.append(el("span", "l", h % 6 ? "" : pad(h)));
    days.reverse().forEach((d) => {
      g.append(el("span", "l", fmt(d, { weekday: "short", day: "numeric" })));
      for (let h = 0; h < 24; h++) {
        const x = E.by.get(key(d))[h], t = `${fmt(d, { weekday: "long", day: "numeric", month: "long" })}, ${pad(h)}:00: ${x ? (x.ek || 0).toFixed(2) + " kWh" : "no data"}`;
        const c = btn("c", null, () => { per = "day"; at = d; energy(); boxes.energy.scrollIntoView({ block: "start" }); });
        c.tabIndex = h ? -1 : 0; c.setAttribute("aria-label", t); c.onpointerenter = c.onfocus = () => (read.textContent = t);
        c.style.background = x ? RAMP[Math.min(5, Math.floor((6 * (x.ek || 0)) / top))] : "transparent"; g.append(c);
      }
    });
    g.onpointerleave = () => (read.textContent = idle);
    const lg = el("div", "dim"); lg.append("0"); RAMP.forEach((c) => { const s = el("span", "sw"); s.style.background = c; s.style.margin = "0 1px 0 3px"; lg.append(s); }); lg.append(` ${top.toFixed(1)}+ kWh an hour`);
    box.append(el("h2", "gap", "When you use electricity, last 4 weeks"), read, g, lg);
  }

  // ---- network usage
  let netRange = "total", netAll = false;
  function network() {
    const U = window.__net, D = U?.data, box = boxes.network; if (!D) return box.replaceChildren(el("div", "", "Network details are unavailable right now."));
    const bar = el("div", "bar"), since = D.since ? fmt(new Date(D.since * 1000), { day: "numeric", month: "long" }) : null;
    [["today", "Today"], ["week", "7 days"], ["total", since ? "Since " + since : "Since hub restart"]].forEach(([k, t]) => { const b = btn("dv-b", t, () => { netRange = k; network(); }); b.setAttribute("aria-pressed", netRange === k); bar.append(b); });
    bar.append(el("span", "sp")); [["Download", BLUE], ["Upload", ORANGE]].forEach(([n, c]) => { const w = el("span", "sw"); w.style.background = c; bar.append(w, el("span", "dim", n)); });
    const use = D.devices.filter((d) => d[netRange][0] + d[netRange][1] > 0).sort((a, b) => b[netRange][0] + b[netRange][1] - a[netRange][0] - a[netRange][1]), max = use[0] ? use[0][netRange][0] + use[0][netRange][1] : 1;
    const dn = use.reduce((a, d) => a + d[netRange][0], 0), up = use.reduce((a, d) => a + d[netRange][1], 0), rec = D.days[0]?.[0];
    box.replaceChildren(el("h2", "", "Who's using the internet"), bar, el("div", "big", U.size(dn + up)), el("div", "dim", `${U.size(dn)} down, ${U.size(up)} up${netRange === "total" ? ", counted by the hub since it last restarted" : rec ? `. Recording began ${fmt(new Date(rec + "T12:00"), { day: "numeric", month: "long" })}` : ". Recording has just begun"}`));
    use.slice(0, 12).forEach((d) => { const [a, b] = d[netRange], r = el("div", "un"), t = el("span", "t"); [[a, BLUE], [b, ORANGE]].forEach(([v, c]) => { if (v > 0) { const i = el("i"); i.style.width = `max(1px, ${(100 * v) / max}%)`; i.style.background = c; t.append(i); } }); r.title = `${d.name}: ${U.size(a)} down, ${U.size(b)} up`; r.append(el("span", "", `${U.icon(d)} ${d.name}`), t, el("span", "n", `${U.size(a)} ↓ ${U.size(b)} ↑`)); box.append(r); });
    box.append(el("h2", "gap", "Internet data over time"));
    const daily = D.days.length > 2, pts = daily ? D.days.map(([d, a, b]) => ({ n: fmt(new Date(d + "T12:00"), { day: "numeric", month: "short" }), a, b })) : D.hours.map(([h, a, b]) => ({ n: new Date(h * 1000).toTimeString().slice(0, 5), a, b }));
    if (pts.length < 2) box.append(el("div", "dim", "Recording has just begun. A chart will appear here within a couple of hours."));
    else { const idle = "Point at or tap a bar for its figures", read = el("div", "dim", idle), every = Math.ceil(pts.length / 8); box.append(read); columns(box, pts.map((p, i) => ({ x: i % every ? "" : p.n, text: `${p.n}: ${U.size(p.a)} down, ${U.size(p.b)} up`, parts: [[p.b, ORANGE], [p.a, BLUE]] })), nice(Math.max(...pts.map((p) => p.a + p.b))), U.size, read, idle); }
    box.append(el("h2", "gap", "Devices"));
    const pick = el("div", "bar"); [[false, "Online now"], [true, "Last 30 days"]].forEach(([v, t]) => { const b = btn("dv-b", t, () => { netAll = v; network(); }); b.setAttribute("aria-pressed", netAll === v); pick.append(b); });
    const wrap = el("div", "scroll"), tb = el("table"), tr = (c, tag) => { const r = el("tr"); c.forEach((x) => r.append(el(tag, tag === "th" ? "dim" : "", x))); tb.append(r); };
    wrap.tabIndex = 0; wrap.setAttribute("aria-label", "Device list");
    tr(["Device", "Address", "Connection", "Last active", "First seen", "ID"], "th");
    const ghost = (d) => !d.online && d.priv && /watch/i.test(d.name), ghosts = D.devices.filter(ghost).length;
    D.devices.filter((d) => (netAll && !ghost(d)) || d.online).sort((a, b) => b.online - a.online || a.name.localeCompare(b.name)).forEach((d) => tr([`${U.icon(d)} ${d.name}`, d.ip, d.link, d.online ? "Online" : d.last ? U.ago(d.last) : "–", d.first ? fmt(new Date(d.first * 1000), { day: "numeric", month: "short", year: "numeric" }) : "–", d.id], "td"));
    wrap.append(tb); box.append(pick, wrap);
    if (netAll && ghosts) box.append(el("div", "dim", `Not listed: ${ghosts} older Watch entries. Apple Watches can change their ID, so one watch may appear many times.`));
  }

  // ---- storage browser
  let path = [];
  const size = (b) => (b >= 1e12 ? (b / 1e12).toFixed(2) + " TB" : b >= 1e10 ? Math.round(b / 1e9) + " GB" : (b / 1e9).toFixed(1) + " GB");
  function storage() {
    const D = window.__nas, box = boxes.storage;
    if (!D?.tree) return box.replaceChildren(el("div", "", "Folder details will appear after the next scan."));
    let list = D.tree, bytes = D.used; const crumbs = el("div", "bar");
    const crumb = (t, p) => { const b = btn("dv-b", window.__nasLabel(t), () => { path = p; storage(); }); if (p.length === path.length) b.setAttribute("aria-pressed", "true"); crumbs.append(b); };
    crumb("NAS", []);
    path.forEach((name, i) => { const f = list.find((x) => x[0] === name); if (!f) return; list = f[2] || []; bytes = f[1]; crumbs.append(el("span", "dim", "›")); crumb(name, path.slice(0, i + 1)); });
    box.replaceChildren(el("h2", "", "Browse folders"), el("div", "dim", "Click a folder to look inside it"), crumbs, el("div", "big", size(bytes)));
    const rest = bytes - list.reduce((a, f) => a + f[1], 0), max = Math.max(...list.map((f) => f[1]), rest, 1);
    const row = (raw, b, go) => { const name = window.__nasLabel(raw); const r = go ? btn("fr", null, go) : el("div", "fr"), t = el("span"), i = el("i"); i.style.width = (100 * b) / max + "%"; if (!go) i.style.background = "#8a94a3"; t.append(i); r.title = name; r.append(el("span", "", name + (go ? " ›" : "")), t, el("span", "n", size(b)), el("span", "n dim p", ((100 * b) / bytes).toFixed(0) + "%")); box.append(r); };
    list.forEach((f) => row(f[0], f[1], f[2]?.length ? () => { path = [...path, f[0]]; storage(); } : null));
    if (rest > 5e7) row("Loose files and smaller folders", rest);
    box.append(el("h2", "gap", "Growth over time"));
    const H = D.history || [];
    if (H.length < 2) return box.append(el("div", "dim", `Recording started ${H[0] ? fmt(new Date(H[0].d + "T12:00"), { day: "numeric", month: "long" }) : "today"}. A chart will appear here after tomorrow's scan.`));
    const a = H[0], z = H.at(-1), grew = z.used - a.used, n = Math.max(1, Math.round((new Date(z.d) - new Date(a.d)) / 864e5)), left = grew > 0 && n >= 14 ? Math.round(D.free / (grew / n)) : 0;
    box.append(el("div", "", `${grew >= 0 ? "Up" : "Down"} ${size(Math.abs(grew))} since ${fmt(new Date(a.d + "T12:00"), { day: "numeric", month: "long" })}${left ? `. At this rate it fills up in about ${left > 730 ? Math.round(left / 365) + " years" : left > 60 ? Math.round(left / 30) + " months" : left + " days"}` : ""}`));
    const idle = "Point at or tap a bar for its figures", read = el("div", "dim", idle); box.append(read);
    const L = H.slice(-60);
    columns(box, L.map((h, i) => ({ x: (L.length - 1 - i) % Math.ceil(L.length / 8) ? "" : fmt(new Date(h.d + "T12:00"), { day: "numeric", month: "short" }), text: `${fmt(new Date(h.d + "T12:00"), { day: "numeric", month: "long" })}: ${size(h.used)} used`, parts: [[h.used, BLUE]] })), D.total, size, read, idle);
  }

  function place() {
    const head = document.getElementById("wh-head"); if (!head) return;
    if (!nav.isConnected) head.after(nav, sub);
    for (const [k, id] of [["energy", "energy"], ["network", "network"], ["storage", "nas-usage"]]) { const p = document.getElementById(id); if (p && !boxes[k].isConnected) p.after(boxes[k]); }
  }
  root.dataset.view = view();
  const start = () => { place(); show(); addEventListener("hashchange", show); addEventListener("net-data", () => view() === "network" && !boxes.network.matches(":hover") && network()); new MutationObserver(place).observe(document.body, { childList: true, subtree: true }); };
  if (document.readyState === "complete") start(); else window.addEventListener("load", start);
})();
