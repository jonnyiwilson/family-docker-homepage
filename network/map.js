// Live network map for the Network tab: hub in the middle, devices around it, moving lines for data.
(() => {
  const NS = "http://www.w3.org/2000/svg", BLUE = "#338ced", ORANGE = "#e76624", LIVE = `http://${location.hostname}:3012/live.json`;
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const sv = (tag, a = {}, text) => { const n = document.createElementNS(NS, tag); for (const k in a) n.setAttribute(k, a[k]); if (text != null) n.textContent = text; return n; };
  const css = `
html[data-view=network] #network .devs{display:none}
#netmap .hd{display:flex;flex-wrap:wrap;justify-content:space-between;gap:.25rem 1rem}
#netmap svg{display:block;width:100%;user-select:none}
#netmap .nd{cursor:pointer;outline:none}
#netmap .nd circle{fill:#263246;stroke:#46546a;stroke-width:1.5;transition:stroke .3s,fill .3s}
#netmap .nd:hover circle,#netmap .nd:focus-visible circle{fill:#34435b;stroke:#cbd3de}
#netmap .nd.busy circle{stroke:#84b9f3;stroke-width:2.5}
#netmap .nd.sel circle{stroke:#fff;stroke-width:3}
#netmap text{fill:#efefef;text-anchor:middle;font-size:11.5px}
#netmap text.d{fill:#aab4c2;font-size:10.5px}
#netmap .nd text{paint-order:stroke;stroke:#1b2433;stroke-width:4px;stroke-linejoin:round}
#netmap .nd text:first-of-type{stroke:none}
#netmap .wire{stroke:#334055;stroke-width:1.2;fill:none}
#netmap .flow{fill:none;stroke-linecap:round;stroke-dasharray:3 13;animation:nm-flow linear infinite;opacity:0;transition:opacity .6s}
#netmap .flow.on{opacity:1}
@keyframes nm-flow{to{stroke-dashoffset:-160}}
#netmap .ring{fill:none;stroke:#338ced;animation:nm-ring 3.2s ease-out infinite;transform-box:fill-box;transform-origin:center}
@keyframes nm-ring{from{transform:scale(1);opacity:.7}to{transform:scale(1.75);opacity:0}}
@media(prefers-reduced-motion:reduce){#netmap .flow,#netmap .ring{animation:none}}
#netmap .info{display:flex;flex-wrap:wrap;gap:.5rem 2rem;align-items:flex-end;margin:.3rem 0 1rem;padding:.7rem .9rem;border-radius:.4rem;background:#263246;min-height:4.2rem}
#netmap .info b{display:block;font-weight:500;font-size:1rem}
#netmap .info .v{font-variant-numeric:tabular-nums}
#netmap .gr{position:relative}
#netmap .key i{display:inline-block;width:10px;height:10px;border-radius:2px;margin:0 .35rem 0 .8rem}`;
  const box = el("section", "dv network"); box.id = "netmap";
  const hd = el("div", "hd"), stamp = el("span", "dim"), stage = el("div"), info = el("div", "info"), gh = el("div", "hd"), graph = el("div", "gr"), key = el("span", "dim key");
  [["Download", BLUE], ["Upload", ORANGE]].forEach(([n, c]) => { const i = el("i"); i.style.background = c; key.append(i, n); });
  hd.append(el("h2", "", "Live map"), stamp); gh.append(el("h2", "", "Internet speed, live"), key);
  info.setAttribute("aria-live", "polite");
  box.append(el("style", "", css), hd, stage, info, gh, graph);
  const U = () => window.__net, seen = () => document.documentElement.dataset.view === "network" && !document.hidden;
  let nodes = new Map(), built = "", sel = null, live = null, hubNode = null, wan = null;
  const short = (s, n) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

  function build() {
    const D = U()?.data; if (!D || !box.offsetWidth) return;
    const groups = ["Cable", "Wi-Fi 5 GHz", "Wi-Fi 2.4 GHz"].map((g) => [g, D.devices.filter((d) => d.online && d.link === g).sort((a, b) => b.total[0] + b.total[1] - a.total[0] - a.total[1])]).filter(([, l]) => l.length);
    const w = stage.clientWidth, sig = w + groups.map(([g, l]) => g + l.map((d) => d.id + d.name)).join();
    if (sig === built) return; built = sig; nodes = new Map();
    const small = w < 640, h = small ? 640 : 600, cx = w / 2, cy = h / 2, rx = w / 2 - (small ? 40 : 80), ry = h / 2 - 58, gap = 1.1;
    const s = sv("svg", { viewBox: `0 0 ${w} ${h}`, height: h, role: "group", "aria-label": "Map of devices on your network" }), wires = sv("g"), tops = sv("g");
    const count = groups.reduce((a, [, l]) => a + l.length + gap, 0), most = Math.max(...D.devices.map((d) => d.total[0] + d.total[1]), 1);
    // Space devices evenly along the oval, not by angle, so the sides don't bunch up.
    const pts = []; let len = 0, px, py;
    for (let i = 0; i <= 720; i++) { const a = -Math.PI / 2 + (i / 720) * 2 * Math.PI, x = rx * Math.cos(a), y = ry * Math.sin(a); if (i) len += Math.hypot(x - px, y - py); pts.push([a, len]); px = x; py = y; }
    const angle = (f) => pts.find(([, l]) => l >= ((f % 1) + 1) % 1 * len)[0];
    let k = gap / 2;
    groups.forEach(([g, list]) => {
      const mid = angle((k + (list.length - 1) / 2) / count);
      list.forEach((d, i) => {
        const a = angle(k / count), q = list.length > 4 && i % 2 ? (small ? 0.7 : 0.76) : 1, x = cx + rx * q * Math.cos(a), y = cy + ry * q * Math.sin(a), r = (small ? 13 : 16) + (small ? 9 : 14) * Math.sqrt((d.total[0] + d.total[1]) / most);
        const L = Math.hypot(x - cx, y - cy), ox = (-(y - cy) / L) * 3.2, oy = ((x - cx) / L) * 3.2, e = 1 - r / L, b = 38 / L;
        const at = (f, m) => `${(cx + (x - cx) * f + ox * m).toFixed(1)},${(cy + (y - cy) * f + oy * m).toFixed(1)}`;
        wires.append(sv("path", { class: "wire", d: `M${cx},${cy}L${x},${y}` }));
        const down = sv("path", { class: "flow", stroke: BLUE, d: `M${at(b, 1)}L${at(e, 1)}` }), up = sv("path", { class: "flow", stroke: ORANGE, d: `M${at(e, -1)}L${at(b, -1)}` });
        wires.append(down, up);
        const n = sv("g", { class: "nd", tabindex: 0, role: "button", "aria-label": d.name + ", show details" }), sp = sv("text", { class: "d", x, y: y + r + 25 });
        n.append(sv("circle", { cx: x, cy: y, r }), sv("text", { x, y: y + r * 0.36, style: `font-size:${r}px` }, U().icon(d)), sv("text", { x, y: y + r + 13 }, short(d.name, small ? 11 : 18)), sp);
        const pick = () => { sel = sel === d.id ? null : d.id; paint(); };
        n.onclick = pick; n.onkeydown = (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); pick(); } };
        tops.append(n); nodes.set(d.id, { n, down, up, sp }); k++;
      });
      k += gap;
      const lx = cx + rx * (small ? 0.42 : 0.4) * Math.cos(mid), ly = cy + ry * (small ? 0.42 : 0.46) * Math.sin(mid), tw = g.length * 6.4 + 16;
      wires.append(sv("rect", { x: lx - tw / 2, y: ly - 12, width: tw, height: 19, rx: 9.5, fill: "#1b2433", stroke: "#334055" }), sv("text", { class: "d", x: lx, y: ly + 2 }, g));
    });
    hubNode = sv("circle", { cx, cy, r: 34, fill: "#1f5fae" });
    tops.append(sv("circle", { class: "ring", cx, cy, r: 34 }), hubNode, sv("text", { x: cx, y: cy - 2, style: "font-size:19px" }, "🌐"), (wan = sv("text", { x: cx, y: cy + 16, style: "font-weight:500" }, "BT hub")));
    s.append(wires, tops); stage.replaceChildren(s); paint();
  }
  const rate = (id) => live?.devices[id] || [0, 0];
  function flow(p, bps) {
    const on = bps > 2000; p.classList.toggle("on", on); if (!on) return;
    // Faster and thicker with more data, on a log scale: 2 kbps to about 100 Mbps.
    const f = Math.min(1, Math.log10(bps / 2000) / 4.7), dur = (9 - 7.5 * f).toFixed(1) + "s";
    p.style.strokeWidth = (1.6 + 3.6 * f).toFixed(1); if (p.style.animationDuration !== dur) p.style.animationDuration = dur;
  }
  function paint() {
    const D = U()?.data; if (!D) return;
    if (sel && !nodes.has(sel)) sel = null;
    for (const [id, o] of nodes) {
      const [a, b] = rate(id); flow(o.down, a); flow(o.up, b);
      o.n.classList.toggle("busy", a + b > 1e6); o.n.classList.toggle("sel", id === sel); o.n.setAttribute("aria-pressed", id === sel);
      o.sp.textContent = a + b > 5e4 ? U().speed(a + b) : "";
    }
    if (hubNode) hubNode.setAttribute("fill", D.wan === false ? "#b3363a" : "#1f5fae");
    stamp.textContent = live ? `averaged over the last ${live.win < 90 ? Math.round(live.win) + " seconds" : Math.round(live.win / 60) + " minutes"}` : "waiting for the first live reading";
    const cell = (l, v) => { const c = el("div"); c.append(el("span", "dim", l), el("div", "v", v)); return c; }, z = U().size;
    if (!sel) {
      const top = [...nodes.keys()].map((id) => [D.devices.find((d) => d.id === id), rate(id)]).filter(([d, r]) => d && r[0] + r[1] > 5e4).sort((x, y) => y[1][0] + y[1][1] - x[1][0] - x[1][1]).slice(0, 3);
      const c = el("div"); c.append(el("b", "", top.length ? "Busiest right now" : "All quiet"), el("span", "dim", top.length ? top.map(([d, r]) => `${d.name} (${U().speed(r[0] + r[1])})`).join(", ") : "No device is using much internet")); info.replaceChildren(c, el("span", "dim", "Select a device for its details"));
      return;
    }
    const d = D.devices.find((x) => x.id === sel), [a, b] = rate(sel), t = el("div"); if (!d) return;
    t.append(el("b", "", `${U().icon(d)} ${d.name}`), el("span", "dim", `${d.ip} · ${d.link}`));
    info.replaceChildren(t, cell("Now", `${U().speed(a)} ↓  ${U().speed(b)} ↑`), cell("Today", `${z(d.today[0])} ↓  ${z(d.today[1])} ↑`), cell("Since hub restart", `${z(d.total[0])} ↓  ${z(d.total[1])} ↑`), cell("First seen", d.first ? new Date(d.first * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "–"), cell("ID for names.json", d.id));
  }
  function draw() {
    const S = live?.samples || []; const w = graph.clientWidth, h = 130, L = 58;
    if (S.length < 3 || !w) return graph.replaceChildren(el("div", "dim", "The graph appears after a few live readings, in under a minute."));
    const top = Math.max(1e6, ...S.map((p) => Math.max(p[1], p[2]))) * 1.1, t1 = S.at(-1)[0], t0 = Math.min(S[0][0], t1 - 120), x = (t) => L + ((t - t0) / (t1 - t0)) * (w - L), y = (v) => 8 + (1 - v / top) * (h - 28);
    const s = sv("svg", { viewBox: `0 0 ${w} ${h}`, height: h, role: "img", "aria-label": `Now ${U().speed(S.at(-1)[1])} down and ${U().speed(S.at(-1)[2])} up` });
    [0, 0.5, 1].forEach((f) => { const v = (top / 1.1) * f; s.append(sv("line", { x1: L, x2: w, y1: y(v), y2: y(v), stroke: "#334055" }), sv("text", { class: "d", x: L - 8, y: y(v) + 4, style: "text-anchor:end" }, f ? (v / 1e6).toFixed(v < 1e7 ? 1 : 0) + " Mbps" : "0")); });
    [[2, ORANGE], [1, BLUE]].forEach(([i, c]) => { const l = S.map((p, n) => `${n ? "L" : "M"}${x(p[0]).toFixed(1)},${y(p[i]).toFixed(1)}`).join(""); s.append(sv("path", { d: `${l}L${x(t1)},${y(0)}L${x(S[0][0])},${y(0)}Z`, fill: c, opacity: 0.16 }), sv("path", { d: l, fill: "none", stroke: c, "stroke-width": 2, "stroke-linejoin": "round" })); });
    const hm = (t) => new Date(t * 1000).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    s.append(sv("text", { class: "d", x: L, y: h - 4, style: "text-anchor:start" }, hm(t0)), sv("text", { class: "d", x: w, y: h - 4, style: "text-anchor:end" }, "Now"));
    graph.replaceChildren(s);
  }
  let busy = false;
  async function tick() {
    if (busy || !seen()) return; busy = true;
    try { const r = await fetch(LIVE); if (r.ok) { live = await r.json(); build(); paint(); draw(); } } catch { stamp.textContent = "Can't refresh right now"; }
    busy = false;
  }
  function place() { const p = document.getElementById("network"); if (p && p.nextElementSibling !== box) p.after(box); }
  const redo = () => { if (seen()) { build(); paint(); draw(); } };
  const start = () => {
    place(); new MutationObserver(place).observe(document.body, { childList: true, subtree: true });
    addEventListener("net-data", redo); addEventListener("dash-view", () => { redo(); tick(); }); document.addEventListener("visibilitychange", tick); addEventListener("resize", redo);
    tick(); setInterval(tick, 7500);
  };
  if (document.readyState === "complete") start(); else window.addEventListener("load", start);
})();
