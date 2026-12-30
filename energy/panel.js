(() => {
  const URL_ = `http://${location.hostname}:3010/energy.json`;
  const BLUE = "#338ced", ORANGE = "#e76624", NS = "http://www.w3.org/2000/svg";
  const gbp = (v) => (v == null ? "–" : "£" + v.toFixed(2));
  const watts = (w) => (w >= 1000 ? (w / 1000).toFixed(2) + " kW" : Math.round(w) + " W");
  const hm = (t) => new Date(t * 1000).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const day = (k) => new Date(k + "T12:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const sv = (tag, a, text) => { const n = document.createElementNS(NS, tag); for (const k in a) n.setAttribute(k, a[k]); if (text != null) n.textContent = text; return n; };
  const css = `
#energy{margin:1rem 2rem 0;padding:1rem 1.25rem 1.1rem;border-radius:.5rem;background:#1b2433;color:#efefef;font-size:.85rem}
#energy .dim{color:#aab4c2}
#energy .hd{display:flex;flex-wrap:wrap;justify-content:space-between;gap:.25rem 1rem;margin-bottom:.7rem}
#energy h2{font-size:1.1rem;font-weight:500}
#energy .tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(9.5rem,1fr));gap:.75rem 1.5rem;margin-bottom:1.1rem}
#energy .big{font-size:1.55rem;line-height:1.3;font-weight:500}
#energy .charts{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,24rem),1fr));gap:1.1rem 2rem}
#energy .ch{display:flex;flex-wrap:wrap;justify-content:space-between;gap:0 1rem;margin-bottom:.3rem}
#energy .plot{position:relative;height:150px}
#energy svg{display:block;width:100%;height:150px}
#energy svg text{fill:#aab4c2;font-size:11px}
#energy .sw{display:inline-block;width:10px;height:10px;border-radius:2px;margin:0 .35rem 0 .8rem}
#energy .tip{position:absolute;top:0;pointer-events:none;background:#0f1623;border:1px solid #3a4658;border-radius:4px;padding:.25rem .5rem;white-space:pre;z-index:5}
#energy details{margin-top:.8rem}
#energy summary{cursor:pointer}
#energy table{margin-top:.4rem;font-variant-numeric:tabular-nums}
#energy td,#energy th{padding:.1rem 1.2rem .1rem 0;text-align:right;font-weight:400}
#energy td:first-child,#energy th:first-child{text-align:left}
@media(max-width:640px){#energy{margin:1rem 1rem 0}}`;

  const box = el("section"); box.id = "energy";
  const body = el("div", "", "Loading energy…");
  box.append(el("style", "", css), body);
  let data = null, failed = false, open = false;

  function niceMax(v) {
    const p = 10 ** Math.floor(Math.log10(v || 1));
    return [1, 2, 3, 4, 5, 8, 10].map((m) => m * p).find((m) => m >= v);
  }
  // Shared frame: gridlines, y labels and a tooltip that follows the pointer.
  function frame(plot, max, fmt) {
    const w = plot.clientWidth || 500, h = 150, L = 42, T = 8, B = 20;
    const s = sv("svg", { viewBox: `0 0 ${w} ${h}`, role: "img" });
    const y = (v) => T + (1 - v / max) * (h - T - B);
    [0, max / 2, max].forEach((v) => {
      s.append(sv("line", { x1: L, x2: w, y1: y(v), y2: y(v), stroke: "#334055", "stroke-width": 1 }));
      s.append(sv("text", { x: L - 6, y: y(v) + 4, "text-anchor": "end" }, fmt(v)));
    });
    const tip = el("div", "tip"); tip.hidden = true;
    plot.append(s, tip);
    const show = (x, text) => { tip.textContent = text; tip.hidden = false; tip.style.left = Math.max(0, Math.min(x + 10, w - tip.offsetWidth)) + "px"; };
    return { s, y, w, h, L, show, hide: () => (tip.hidden = true) };
  }
  function powerChart(plot, pts) {
    if (pts.length < 2) return plot.append(el("div", "dim", "No readings in the last 24 hours"));
    const max = niceMax(Math.max(...pts.map((p) => p[1])));
    const f = frame(plot, max, (v) => (max >= 1000 ? v / 1000 + " kW" : v + " W"));
    f.s.setAttribute("aria-label", "Electricity use over the last 24 hours");
    const t1 = data.now, t0 = t1 - 86400, x = (t) => f.L + ((t - t0) / (t1 - t0)) * (f.w - f.L);
    // Break the line where readings are missing.
    const runs = []; let prev = -1e9;
    pts.forEach((p) => { if (p[0] - prev > 900) runs.push([]); runs.at(-1).push(p); prev = p[0]; });
    runs.forEach((r) => {
      const line = r.map((p, i) => `${i ? "L" : "M"}${x(p[0]).toFixed(1)},${f.y(p[1]).toFixed(1)}`).join("");
      f.s.append(sv("path", { d: `${line}L${x(r.at(-1)[0]).toFixed(1)},${f.y(0)}L${x(r[0][0]).toFixed(1)},${f.y(0)}Z`, fill: BLUE, opacity: 0.15 }));
      f.s.append(sv("path", { d: line, fill: "none", stroke: BLUE, "stroke-width": 2, "stroke-linejoin": "round" }));
    });
    const step = f.w < 420 ? 6 : 4, d = new Date(t0 * 1000); d.setMinutes(0, 0, 0);
    for (let i = 0; i < 26; i++) {
      d.setHours(d.getHours() + 1); const t = d / 1000;
      if (t < t1 && d.getHours() % step === 0 && x(t) > f.L + 14 && x(t) < f.w - 16) f.s.append(sv("text", { x: x(t), y: f.h - 4, "text-anchor": "middle" }, hm(t)));
    }
    const cross = sv("line", { y1: 8, y2: f.h - 20, stroke: "#aab4c2", "stroke-width": 1, visibility: "hidden" });
    f.s.append(cross);
    plot.onpointermove = (e) => {
      const t = t0 + ((e.clientX - plot.getBoundingClientRect().left - f.L) / (f.w - f.L)) * 86400;
      const p = pts.reduce((a, b) => (Math.abs(b[0] - t) < Math.abs(a[0] - t) ? b : a));
      cross.setAttribute("x1", x(p[0])); cross.setAttribute("x2", x(p[0])); cross.setAttribute("visibility", "visible");
      f.show(x(p[0]), `${hm(p[0])}  ${watts(p[1])}`);
    };
    plot.onpointerleave = () => { f.hide(); cross.setAttribute("visibility", "hidden"); };
  }
  function costChart(plot, days) {
    const f = frame(plot, niceMax(Math.max(1, ...days.map((d) => (d.elec || 0) + (d.gas || 0)))), (v) => "£" + (v % 1 ? v.toFixed(1) : v));
    f.s.setAttribute("aria-label", "Daily energy cost, last 30 days");
    const slot = (f.w - f.L) / days.length, bw = Math.min(24, slot - 2);
    days.forEach((d, i) => {
      const x = f.L + i * slot + (slot - bw) / 2, e = d.elec || 0, g = d.gas || 0, r = Math.min(3, bw / 2);
      const top = f.y(e + g), mid = f.y(e), a = i === days.length - 1 ? 0.6 : 1;
      const cap = (y0, y1, c) => y0 - y1 > 0.5 && f.s.append(sv("path", { d: `M${x},${y0}V${y1 + r}q0,${-r} ${r},${-r}H${x + bw - r}q${r},0 ${r},${r}V${y0}Z`, fill: c, opacity: a }));
      if (g) { f.s.append(sv("rect", { x, y: mid, width: bw, height: Math.max(0, f.y(0) - mid), fill: BLUE, opacity: a })); cap(mid - 2, top, ORANGE); }
      else cap(f.y(0), mid, BLUE);
      if ((days.length - 1 - i) % 7 === 0) f.s.append(sv("text", { x: Math.min(x + bw / 2, f.w - 18), y: f.h - 4, "text-anchor": "middle" }, i === days.length - 1 ? "Today" : new Date(d.d + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" })));
    });
    plot.onpointermove = (ev) => {
      const i = Math.max(0, Math.min(days.length - 1, Math.floor((ev.clientX - plot.getBoundingClientRect().left - f.L) / slot))), d = days[i];
      f.show(f.L + i * slot, `${day(d.d)}${i === days.length - 1 ? " (so far)" : ""}\nElectricity ${gbp(d.elec)}\nGas ${gbp(d.gas)}`);
    };
    plot.onpointerleave = f.hide;
  }
  function render() {
    if (!data) { body.textContent = failed ? "Energy data is unavailable right now." : "Loading energy…"; return; }
    const D = data, old = !D.demand || D.now - D.demand.t > 900;
    const hd = el("div", "hd");
    hd.append(el("h2", "", "Home energy"));
    hd.append(el("span", "dim", (failed ? "Can't refresh · " : "") + (D.demand ? `${old ? "last reading" : "updated"} ${old ? new Date(D.demand.t * 1000).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : hm(D.demand.t)}` : "no readings")));
    const tiles = el("div", "tiles");
    const tile = (label, big, small) => { const t = el("div"); t.append(el("div", "dim", label), el("div", "big", big), el("div", "dim", small)); tiles.append(t); };
    const kwh = (v) => (v == null ? "no reading yet" : v.toFixed(1) + " kWh");
    const sum = (a, b) => (a == null || b == null ? null : a + b);
    const now = sum(D.elec.cost, D.gas.cost), was = sum(D.elec.yesterday, D.gas.yesterday);
    tile("Cost today", gbp(now), now == null || was == null ? "electricity and gas" : Math.abs(now - was) < 0.005 ? "same as yesterday by now" : `${gbp(Math.abs(now - was))} ${now > was ? "more" : "less"} than yesterday by now`);
    tile("Using now", !D.demand || old ? "–" : watts(D.demand.v), D.demand && !old && D.rate ? `about ${Math.round((D.demand.v / 1000) * D.rate * 100)}p an hour` : "electricity");
    tile("This month", D.month ? gbp(D.month.elec + D.month.gas) : "–", D.month?.missing ? `${D.month.missing} days missing` : "so far");
    tile("Electricity today", gbp(D.elec.cost), kwh(D.elec.kwh));
    tile("Gas today", gbp(D.gas.cost), kwh(D.gas.kwh));
    // The plug only reports changes, so a steady 0 W can legitimately be hours old.
    tile("Washer dryer", D.washer.w ? watts(D.washer.w.v) : "–", D.washer.kwh == null ? "0 kWh today" : D.washer.kwh.toFixed(1) + " kWh today");
    const st = D.standing, note = el("div", "dim"); note.style.marginTop = ".8rem";
    if (st?.elec != null && st.gas != null) note.textContent = `Daily and monthly costs include standing charges of ${Math.round((st.elec + st.gas) * 100)}p a day (${Math.round(st.elec * 100)}p electricity, ${Math.round(st.gas * 100)}p gas). Hourly and appliance costs don't.`;
    const charts = el("div", "charts"), c1 = el("div"), c2 = el("div"), h1 = el("div", "ch"), h2 = el("div", "ch"), p1 = el("div", "plot"), p2 = el("div", "plot"), lg = el("span", "dim");
    h1.append(el("span", "", "Electricity, last 24 hours"));
    [["Electricity", BLUE], ["Gas", ORANGE]].forEach(([n, c]) => { const s = el("span", "sw"); s.style.background = c; lg.append(s, n); });
    h2.append(el("span", "", "Daily cost, last 30 days"), lg);
    c1.append(h1, p1); c2.append(h2, p2); charts.append(c1, c2);
    const det = el("details"), tb = el("table"), tr = (cells, tag) => { const r = el("tr"); cells.forEach((c) => r.append(el(tag, "", c))); tb.append(r); };
    det.open = open; det.ontoggle = () => (open = det.open);
    det.append(el("summary", "dim", "Daily figures (including standing charges)"), tb);
    tr(["Day", "Electricity", "Gas", "Total"], "th");
    [...D.days].reverse().forEach((d) => tr([day(d.d), gbp(d.elec), gbp(d.gas), gbp(sum(d.elec, d.gas))], "td"));
    body.replaceChildren(hd, tiles, note, charts, det);
    powerChart(p1, D.power); costChart(p2, D.days);
  }
  async function load() {
    try { const r = await fetch(URL_); if (!r.ok) throw 0; data = await r.json(); failed = false; } catch { failed = true; }
    if (!box.matches(":hover") || !data) render();
  }
  function place() {
    if (box.isConnected) return;
    const head = document.getElementById("today") || document.getElementById("information-widgets");
    if (head) { head.after(box); render(); }
  }
  const start = () => {
    place(); load();
    setInterval(() => document.hidden || load(), 60000);
    document.addEventListener("visibilitychange", () => document.hidden || load());
    let w = innerWidth; addEventListener("resize", () => { if (innerWidth !== w) { w = innerWidth; render(); } });
    addEventListener("dash-view", () => box.offsetWidth && render());
    new MutationObserver(place).observe(document.body, { childList: true, subtree: true });
  };
  if (document.readyState === "complete") start(); else window.addEventListener("load", start);
})();
