// A small local page exercises the command's clocks and cache without building a room.
const fs = require("node:fs"),
  http = require("node:http"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { execFile, execFileSync } = require("node:child_process");
const root = path.resolve(".jekyll-cache/visual-qa/first-request");
fs.mkdirSync(root, { recursive: true });
const assets = ["home-scene/controller.mjs", "models/home/manifest.json", "models/home/home-shell.glb"];
const body = `<!doctype html><title>Set the two clocks</title>
<button id="home-3d" data-home-desk-mode="3d">Open</button>
<div data-home-desk-scene style="width:100px;height:100px"></div>
<script>
const scene=document.querySelector("div");
scene.getSceneEvidence=()=>({loading:{stages:[],lightCache:{state:"fixture"}},simulation:{},currentRoom:"fixture",canvasWidth:100,canvasHeight:100});
document.querySelector("button").onclick=async()=>{
const start=performance.now();
await Promise.all(${JSON.stringify(assets)}.map(x=>fetch("/assets/"+x+"?v=probe").then(r=>r.text())));
setTimeout(()=>{
scene.dataset.sceneState="ready";
scene.getSceneEvidence=()=>({loading:{firstFrameMilliseconds:ms,stages:[],lightCache:{state:"fixture"}},simulation:{},currentRoom:"fixture",canvasWidth:100,canvasHeight:100});
const ms=performance.now()-start;
},67)
};
</script>`;
const transfers = [];
const server = http.createServer((req, res) => {
  if (req.url === "/") return res.writeHead(200, { "Content-Type": "text/html", "Cache-Control": "no-store" }).end(body);
  if (req.url.startsWith("/assets/")) {
    transfers.push(req.url);
    return res.writeHead(200, { "Content-Type": "text/plain", "Cache-Control": "public, max-age=600" }).end("A single object");
  }
  res.writeHead(404).end();
});
async function check(name) {
  transfers.length = 0;
  const out = path.join(root, name + ".json");
  let script = "bin/measure_coastal_startup.cjs";
  if (name === "old") {
    const source = execFileSync("git", ["show", "37ef5c318:" + script], { encoding: "utf8" });
    script = path.join(root, "legacy.cjs");
    fs.writeFileSync(script, source.replace('"./coastal_probe_avatar.cjs"', 'path.resolve("bin/coastal_probe_avatar.cjs")'));
  }
  const env = { ...process.env, OVERRIDES: name === "override" ? "unused.mjs=bin/coastal_probe_avatar.cjs" : "" };
  await require("node:util").promisify(execFile)(
    process.execPath,
    [script, "--url", "http://127.0.0.1:" + server.address().port + "/", "--warm", "--idle", "0", "--timeout", "10000", "--out", out],
    { env, timeout: 60000 }
  );
  const { result: r } = JSON.parse(fs.readFileSync(out, "utf8"));
  assert.ok(!r.failure, JSON.stringify(r.failure));
  const distinct = new Set(transfers);
  assert.equal(distinct.size, 3);
  console.log(
    name,
    "requests",
    transfers.length,
    "application",
    r.evidence.loading.firstFrameMilliseconds,
    "command",
    r.wallMs,
    "click",
    r.clickToReadyMs,
    "cache",
    r.httpCache
  );
  if (name === "old") return;
  assert.equal(transfers.length, name === "override" ? 6 : 3);
  assert.equal(r.httpCache, name === "override" ? "routing" : "native");
  for (const t of [r, r.prime]) {
    assert.ok(Math.abs(t.clickToReadyMs - t.evidence.loading.firstFrameMilliseconds) < 5);
    assert.equal(t.requests.length, 3);
    assert.ok(t.requests.every((v) => (v.transferSize === 0) === (name === "current" && t === r)));
  }
}
server.listen(0, "127.0.0.1", async () => {
  try {
    for (const t of process.argv.slice(2)) await check(t);
  } catch (e) {
    console.error(e);
    process.exitCode = 1;
  } finally {
    server.close();
  }
});
