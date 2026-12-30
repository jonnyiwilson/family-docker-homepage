(() => {
  const D = /*DATA*/null;
  if (!D) return;
  window.__nas = D;
  // Friendlier names on the dashboard only: "NAS folder": "label shown".
  const LABELS = window.__site?.folderLabels || {};
  const label = (window.__nasLabel = (n) => LABELS[n] || n);
  const FIXED = { Media: "#338ced", Archives: "#e76624", "Virtual Machines": "#00a888", Projects: "#d28e05" };
  const spare = ["#e24d8b", "#0aac23", "#9887ef", "#eb6263"];
  const colour = {};
  D.top.forEach((f) => (colour[f.name] = FIXED[f.name] || spare.shift()));
  const OTHER = "#8a94a3", FREE = "rgba(255,255,255,.12)";
  const size = (b) => (b >= 1e12 ? (b / 1e12).toFixed(2) + " TB" : Math.round(b / 1e9) + " GB");
  const pct = (b) => ((100 * b) / D.total).toFixed(b / D.total < 0.1 ? 1 : 0) + "%";
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const css = `
#nas-usage{margin:1rem 2rem 0;padding:1rem 1.25rem 1.1rem;border-radius:.5rem;background:#1b2433;color:#efefef;font-size:.85rem}
@media(max-width:640px){#nas-usage{margin:1rem 1rem 0}}
#nas-usage .hd{display:flex;flex-wrap:wrap;justify-content:space-between;gap:.25rem 1rem;margin-bottom:.7rem}
#nas-usage h2{font-size:1.1rem;font-weight:500}
#nas-usage .dim{color:#aab4c2}
#nas-usage .bar{display:flex;gap:2px;height:22px}
#nas-usage .bar i{display:block;min-width:3px;flex-basis:0}
#nas-usage .bar i:first-child{border-radius:4px 0 0 4px}
#nas-usage .bar i:last-child{border-radius:0 4px 4px 0}
#nas-usage .bar i:hover,#nas-usage .row:hover .fill{filter:brightness(1.2)}
#nas-usage .lg{display:flex;flex-wrap:wrap;gap:.35rem 1.25rem;margin:.65rem 0 1rem}
#nas-usage .lg b{font-weight:500}
#nas-usage .sw{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:.4rem}
#nas-usage .rows{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,24rem),1fr));gap:.4rem 2rem;margin-top:.45rem}
#nas-usage .row{display:grid;grid-template-columns:11rem 1fr 4.2rem;gap:.6rem;align-items:center}
#nas-usage .row span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#nas-usage .row .n{text-align:right;font-variant-numeric:tabular-nums}
#nas-usage .fill{height:10px;border-radius:0 4px 4px 0;min-width:2px}
@media(max-width:640px){#nas-usage .row{grid-template-columns:8.5rem 1fr 4rem}}`;

  function build() {
    const box = el("section");
    box.id = "nas-usage";
    box.append(el("style", "", css));
    const hd = el("div", "hd");
    hd.append(el("h2", "", "NAS storage"));
    const when = new Date(D.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    hd.append(el("span", "dim", `${size(D.used)} used of ${size(D.total)} · measured ${when}`));
    box.append(hd);

    const known = D.top.reduce((s, f) => s + f.bytes, 0);
    const parts = D.top.map((f) => ({ ...f, c: colour[f.name] }));
    parts.push({ name: "Everything else", bytes: Math.max(0, D.used - known), c: OTHER });
    parts.push({ name: "Free", bytes: D.free, c: FREE });
    const bar = el("div", "bar"), lg = el("div", "lg");
    parts.forEach((p) => {
      const seg = el("i");
      seg.style.flexGrow = p.bytes / D.total;
      seg.style.background = p.c;
      seg.title = `${p.name}: ${size(p.bytes)} (${pct(p.bytes)})`;
      bar.append(seg);
      const item = el("span"), sw = el("span", "sw");
      sw.style.background = p.c;
      item.append(sw, el("span", "", p.name + " "), el("b", "", size(p.bytes)), el("span", "dim", " " + pct(p.bytes)));
      lg.append(item);
    });
    box.append(bar, lg, el("div", "dim", "Biggest folders"));

    const rows = el("div", "rows");
    D.sub.forEach((f) => {
      const row = el("div", "row"), track = el("div"), fill = el("div", "fill");
      row.title = `${f.parent} / ${label(f.name)}: ${size(f.bytes)} (${pct(f.bytes)} of the NAS)`;
      fill.style.width = (100 * f.bytes) / D.sub[0].bytes + "%";
      fill.style.background = colour[f.parent] || OTHER;
      track.append(fill);
      row.append(el("span", "", label(f.name)), track, el("span", "n", size(f.bytes)));
      rows.append(row);
    });
    box.append(rows);
    return box;
  }

  // Homepage redraws itself, so put the chart back whenever it goes missing.
  function place() {
    if (document.getElementById("nas-usage")) return;
    const head = document.getElementById("network") || document.getElementById("energy") || document.getElementById("information-widgets");
    if (head) head.after(build());
  }
  const start = () => {
    place();
    new MutationObserver(place).observe(document.body, { childList: true, subtree: true });
  };
  if (document.readyState === "complete") start();
  else window.addEventListener("load", start);
})();
