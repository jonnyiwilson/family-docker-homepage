// Run: node --test site/health.test.js
const test = require("node:test"), assert = require("node:assert"), http = require("http"), H = require("./health.js");
const c = (State, Status = "Up 3 days") => ({ State, Status });
test("each container state gets the right verdict", () => {
  const cases = [
    [c("running"), true, "healthy"], [c("running", "Up 3 days (healthy)"), true, "healthy"], [c("running"), null, "healthy"],
    [c("running", "Up 3 days (unhealthy)"), true, "degraded"], [c("running", "Up 5 seconds (health: starting)"), true, "degraded"],
    [c("running"), false, "degraded"], [c("restarting", "Restarting (1) 5 seconds ago"), false, "degraded"],
    [c("exited", "Exited (0) 2 hours ago"), false, "offline"], [c("exited", "Exited (137) 2 hours ago"), null, "offline"], [c("dead"), null, "offline"], [c("created"), null, "offline"], [c("paused", "Up 3 days (Paused)"), true, "offline"],
    [null, null, "offline"], [undefined, null, "unknown"], [undefined, false, "unknown"], [undefined, true, "healthy"],
  ];
  for (const [box, said, want] of cases) assert.equal(H.judge(box, said)[0], want, JSON.stringify([box, said]));
  assert.equal(H.judge(null, true, false)[0], "healthy"); assert.equal(H.judge(null, false, false)[0], "offline"); assert.equal(H.judge(null, null, false)[0], "unknown");
});
test("healthy is only claimed with proof", () => { assert.equal(H.judge(c("running"), true)[1], ""); assert.equal(H.judge(c("running", "Up 1 day (healthy)"), null)[1], ""); assert.equal(H.judge(c("running"), null)[1], "Running"); });
test("the overall state is the worst one", () => { assert.equal(H.worst(["healthy", "unknown"]), "unknown"); assert.equal(H.worst(["unknown", "degraded", "healthy"]), "degraded"); assert.equal(H.worst(["degraded", "offline"]), "offline"); assert.equal(H.worst([]), "healthy"); });
test("limits are reported", () => {
  assert.deepEqual(H.limits({ disks: [{ name: "A", used: 89, total: 100 }, { name: "B" }], mem: { used: 50, total: 100 }, temp: 50 }), []);
  assert.equal(H.limits({ disks: [{ name: "A", used: 95, total: 100 }], mem: { used: 97, total: 100 }, temp: 85 }).length, 3);
});
test("services.yaml is read, ignoring comments", () => {
  const y = '- Media:\n    - Plex:\n        icon: plex.svg\n        href: http://a:1/web\n        container: plex\n        widget:\n          url: http://x\n    - "VPN (Gluetun)":\n        # href: http://no\n        container: gluetun\n';
  assert.deepEqual(H.readServices(y), [{ name: "Plex", href: "http://a:1/web", container: "plex" }, { name: "VPN (Gluetun)", container: "gluetun" }]);
});
test("answers: ok, broken, closed and unresolvable are told apart", async () => {
  const s = http.createServer((q, r) => { r.statusCode = q.url === "/bad" ? 503 : q.url === "/login" ? 401 : 200; r.end(); }); await new Promise((r) => s.listen(0, "127.0.0.1", r)); const u = "http://127.0.0.1:" + s.address().port;
  assert.equal(await H.answers(u), true); assert.equal(await H.answers(u + "/login"), true); assert.equal(await H.answers(u + "/bad"), false);
  assert.equal(await H.answers(u.replace("127.0.0.1", "away.test"), { "away.test": "127.0.0.1" }), true); s.close(); s.closeAllConnections();
  assert.equal(await H.answers(u), false); assert.equal(await H.answers("http://nope.invalid"), null); assert.equal(await H.answers("https://box.tail1234.ts.net:5443"), null);
});
test("a NAS that isn't there is offline", async () => { assert.equal((await H.nasServer({ name: "NAS", host: "203.0.113.1" })).state, "offline"); });
