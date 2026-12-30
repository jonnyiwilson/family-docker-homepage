(() => {
  const SRC = `http://${location.hostname}:3012/network.json`, DAY = 86400;
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const U = (window.__net = {
    data: null,
    size: (b) => (b >= 1e12 ? (b / 1e12).toFixed(2) + " TB" : b >= 1e10 ? Math.round(b / 1e9) + " GB" : b >= 1e9 ? (b / 1e9).toFixed(1) + " GB" : b >= 1e6 ? Math.round(b / 1e6) + " MB" : b > 0 ? "<1 MB" : "0"),
    speed: (b) => (b >= 1e6 ? (b / 1e6).toFixed(1) + " Mbps" : Math.round(b / 1e3) + " kbps"),
    icon: (d) => { const s = `${d.name} ${d.host} ${d.type}`; return /watch/i.test(s) ? "⌚" : /tv|roku/i.test(s) ? "📺" : /ps5|playstation|xbox/i.test(s) ? "🎮" : /p110|plug|washer|octo/i.test(s) ? "🔌" : /l[45]\d\d|lamp|light/i.test(s) ? "💡" : /alexa|echo/i.test(s) ? "🔊" : /server|nas|pve|homeassistant/i.test(s) ? "🗄️" : /switch|sg105/i.test(s) ? "🔀" : /iphone|ipad|pixel|phone/i.test(s) ? "📱" : /pc|thinkstation|macbook|laptop/i.test(s) ? "💻" : "🔹"; },
    ago: (t) => { const s = Date.now() / 1000 - t; return s < 3600 ? Math.max(1, Math.round(s / 60)) + " min ago" : s < DAY ? Math.round(s / 3600) + " h ago" : Math.round(s / DAY) + " days ago"; },
  });
  const css = `
#network{margin:1rem 2rem 0;padding:1rem 1.25rem 1.1rem;border-radius:.5rem;background:#1b2433;color:#efefef;font-size:.85rem}
#network .dim{color:#aab4c2}
#network .hd{display:flex;flex-wrap:wrap;justify-content:space-between;gap:.25rem 1rem;margin-bottom:.7rem}
#network h2{font-size:1.1rem;font-weight:500}
#network .tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(9.5rem,1fr));gap:.75rem 1.5rem;margin-bottom:1rem}
#network .big{font-size:1.55rem;line-height:1.3;font-weight:500}
#network .devs{display:grid;grid-template-columns:repeat(auto-fill,minmax(13rem,1fr));gap:.45rem}
#network .dev{display:grid;grid-template-columns:1.4rem 1fr;gap:.1rem .5rem;padding:.45rem .6rem;border-radius:.35rem;background:#263246}
#network .dev span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#network .dev .s{grid-column:2;font-size:.75rem}
#network .new{margin-bottom:.9rem;padding:.5rem .7rem;border-left:3px solid #d28e05;background:#263246;border-radius:0 .35rem .35rem 0}
@media(max-width:640px){#network{margin:1rem 1rem 0}#network .devs{grid-template-columns:1fr 1fr}}`;
  const box = el("section"); box.id = "network";
  const body = el("div", "", "Loading network…"); box.append(el("style", "", css), body);
  let failed = false;
  function render() {
    const D = U.data;
    if (!D) { body.textContent = failed ? "The network list is unavailable right now." : "Loading network…"; return; }
    const now = Date.now() / 1000, on = D.devices.filter((d) => d.online), wifi = on.filter((d) => d.link !== "Cable").length, sum = (k, i) => D.devices.reduce((a, d) => a + (d[k]?.[i] || 0), 0);
    const hd = el("div", "hd"), old = now - D.at > 900, tiles = el("div", "tiles");
    hd.append(el("h2", "", "Network"), el("span", "dim", `${failed || D.failed ? "Can't refresh · " : ""}${old ? "last read" : "updated"} ${new Date(D.at * 1000).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`));
    const tile = (a, b, c) => { const t = el("div"); t.append(el("div", "dim", a), el("div", "big", b), el("div", "dim", c)); tiles.append(t); };
    tile("Devices online", String(on.length), `${wifi} on Wi-Fi, ${on.length - wifi} on cable`);
    tile("Internet", D.wan == null ? "–" : D.wan ? "Connected" : "Down", D.since ? `hub on for ${Math.floor((now - D.since) / DAY)} days` : "");
    const rates = D.devices.some((d) => d.now), span = `average, last ${D.win < 90 ? Math.round(D.win) + " sec" : Math.round(D.win / 60) + " min"}`;
    tile("Downloading", rates ? U.speed(sum("now", 0)) : "–", rates ? span : "ready in 5 minutes");
    tile("Uploading", rates ? U.speed(sum("now", 1)) : "–", rates ? span : "ready in 5 minutes");
    tile("Data today", U.size(sum("today", 0) + sum("today", 1)), `${U.size(sum("today", 0))} down, ${U.size(sum("today", 1))} up`);
    body.replaceChildren(hd, tiles);
    // Phones and watches that hide their identity look new each time, so they're left out here.
    const fresh = D.devices.filter((d) => d.first && now - d.first < 7 * DAY && !d.priv);
    if (fresh.length) { const n = el("div", "new"); n.append(el("b", "", "New this week: "), fresh.map((d) => `${d.name} (${d.ip}, joined ${U.ago(d.first)})`).join(", ")); body.append(n); }
    const devs = el("div", "devs");
    on.sort((a, b) => b.total[0] + b.total[1] - a.total[0] - a.total[1]).forEach((d) => {
      const c = el("div", "dev"), busy = d.now && d.now[0] + d.now[1] > 1e5; c.title = `${d.name}, ${d.ip}, ID ${d.id}`;
      c.append(el("span", "", U.icon(d)), el("span", "", d.name), el("span", "dim s", busy ? `${d.link} · ${U.speed(d.now[0] + d.now[1])}` : d.link)); devs.append(c);
    });
    body.append(devs);
  }
  async function load() {
    try { const r = await fetch(SRC); if (!r.ok) throw 0; U.data = await r.json(); failed = false; } catch { failed = true; }
    render(); dispatchEvent(new Event("net-data"));
  }
  function place() { if (box.isConnected) return; const h = document.getElementById("energy") || document.getElementById("dash-nav") || document.getElementById("information-widgets"); if (h) { h.after(box); render(); } }
  const start = () => { place(); load(); setInterval(() => document.hidden || load(), 60000); document.addEventListener("visibilitychange", () => document.hidden || load()); new MutationObserver(place).observe(document.body, { childList: true, subtree: true }); };
  if (document.readyState === "complete") start(); else window.addEventListener("load", start);
})();
