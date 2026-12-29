// Run from the local checkout with its normal site already served on port 8080.
// Both visits use the same scene. Only the traversal of the driver's ready list changes.
const fs = require("node:fs"),
  path = require("node:path"),
  http = require("node:http");
const assert = require("node:assert/strict");
const git = require("node:child_process").execFileSync;
const { chromium } = require("playwright");
const name = process.argv[2],
  trial = name?.startsWith("budget");
assert.match(name, /^(current|budget)\d+$/);
const output = process.env.OUT || ".jekyll-cache/visual-qa/gate-links";
const port = 4139,
  base = "http://127.0.0.1:" + port;
const proxy = http.createServer((req, res) => {
  if (!["GET", "HEAD"].includes(req.method)) {
    res.writeHead(405);
    res.end();
    return;
  }
  const request = http.request(
    { hostname: "127.0.0.1", port: 8080, path: req.url, method: req.method, headers: { ...req.headers, host: "127.0.0.1:8080" } },
    (r) => {
      res.writeHead(r.statusCode, r.headers);
      r.pipe(res);
    }
  );
  request.on("error", () => {
    res.writeHead(502);
    res.end();
  });
  request.end();
});
const scripts = new Map();
function read(file) {
  if (!scripts.has(file))
    scripts.set(
      file,
      git("git", ["show", "6bd2e02c6:assets/js/home-scene/" + file], { encoding: "utf8", maxBuffer: 3000000 }).replaceAll("\r\n", "\n")
    );
  return scripts.get(file);
}
function patch(file, a, b) {
  const source = read(file);
  assert(source.includes(a), a);
  assert.equal(source.indexOf(a), source.lastIndexOf(a), a);
  scripts.set(file, source.replace(a, b));
}
const driver = "program-warmup.mjs",
  scene = "controller.mjs";
const pin = JSON.parse(fs.readFileSync("artwork/concepts/coastal-home/2026-12-24-room-views/steps-warm.json"))[0];
patch(scene, pin.find, pin.replace);
patch(scene, "if (timing) timing.attached = performance.now() - startupStart;", '$& window.mark?.("attach:"+entry.file);');
patch(scene, "roomFinishing = value;", '$& window.mark?.(value ? "locked" : "available");');
patch(scene, "function loadWalkDetail(onProgress) {", '$& window.mark?.("warmup");');
patch(scene, "const ready = await prepareFramePrograms(renderer, scene, camera, {", 'window.mark?.("programs:"+(roots?.length ?? "all"));$&');
patch(scene, "if (lift && wait) wholeHomeWarmup.ready = ready;", 'window.mark?.("done:"+(roots?.length ?? "all")); $&');
patch("walk-entry.mjs", 'on(button, "click", () => {', '$& window.mark?.("clicked");');
patch("walk-controls.mjs", 'stage.classList.toggle("is-world-walking", active);', '$& if(active) window.mark?.("walking");');
patch("walk-controls.mjs", "builder = createWalkFieldBuilder({", 'window.mark?.("builder"); $&');
patch("colliders.mjs", "if (field.load(data)) landedNow();", 'globalThis.mark?.("reply:" + data.version); $&');
patch(
  driver,
  "const queue = createCompileQueue(renderer, timeout, shouldContinue);\n  if (!queue.active() || !canPreparePrograms(renderer)) return false;\n  const slots",
  "const queue = createCompileQueue(renderer, timeout, shouldContinue, roots?.length || 0);\n  if (!queue.active() || !canPreparePrograms(renderer)) return false;\n  const slots"
);
patch(
  driver,
  "function createCompileQueue(renderer, timeout, shouldContinue) {",
  "function createCompileQueue(renderer, timeout, shouldContinue, count=0) {const budget = " + (trial ? "count > 1 ? 3 : 0" : "0") + ";"
);
patch(driver, "async drain(limit, onResolved) {", "$& let deadline = budget ? performance.now()+budget : 0;");
patch(
  driver,
  "const ready = [...compiling].find((program) => program.isReady());",
  "const search=performance.now(); $& const readyAt=performance.now();"
);
patch(
  driver,
  "ready.getUniforms();",
  "if (window.gate) { if(window.gate.seen.has(ready)) window.gate.duplicates++; window.gate.seen.add(ready); } $&"
);
patch(
  driver,
  "await new Promise((resolve) => later(resolve, ready ? 0 : 16));",
  `
 const linked = performance.now();
 const cheap = ready && budget && linked < deadline;
 const event = { at: window.gate && Math.round(linked-window.gate.t0),count, limit, poll:readyAt-search, linked: linked - readyAt, ready:!!ready, cheap:!!cheap, waiting:compiling.size};
 window.gate?.turns.push(event);
 if (cheap) continue;
 $&
 const resume=performance.now();
 event.delay=resume-linked;
 if (budget) deadline = resume+budget;
`
);
async function run() {
  if (process.env.CHECK) return;
  fs.mkdirSync(output, { recursive: true });
  await new Promise((resolve, reject) => proxy.once("error", reject).listen(port, "127.0.0.1", resolve));
  const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu-rasterization"] });
  try {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (c) => {
      if (c.type() === "error") errors.push(c.text() + " " + c.location().url);
    });
    await page.clock.setFixedTime(new Date("2026-10-23T13:00:00-07:00"));
    await page.addInitScript(() => localStorage.setItem("coastal-home-visited", "1"));
    await page.route(/\/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
    await page.route(/\/assets\/js\/home-scene\/.*\.mjs/, (r) => {
      const url = new URL(r.request().url()),
        file = url.pathname.split("home-scene/")[1];
      if (url.origin !== base || !scripts.has(file)) return r.continue();
      return r.fulfill({ body: read(file), contentType: "text/javascript" });
    });
    await page.goto(base + "/?sound=0&look=realistic&detail-timing=1", { waitUntil: "domcontentloaded" });
    const start = Date.now();
    await page.locator('[data-home-desk-mode="3d"]').click();
    const scene = page.locator("[data-home-desk-scene]");
    await scene.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 150000 });
    const ready = Date.now() - start;
    console.log(name, "ready", ready);
    await scene.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1500);
    const gpu = await scene.evaluate((e) => {
      const gl = e.querySelector("canvas").getContext("webgl2");
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      window.gate = { events: [], turns: [], frames: [], duplicates: 0, seen: new WeakSet() };
      const start = (window.gate.t0 = performance.now());
      let last = start;
      window.mark = (tag) => gate.events.push([Math.round(performance.now() - start), tag]);
      (function tick() {
        const now = performance.now();
        gate.frames.push([Math.round(now - start), Math.round(now - last)]);
        last = now;
        requestAnimationFrame(tick);
      })();
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "unknown";
    });
    assert.match(gpu, /NVIDIA/);
    const mark = (tag) => page.evaluate((tag) => window.mark(tag), tag);
    await mark("full");
    await page.locator("[data-world-fullscreen]").first().click();
    const ui = page.locator("[data-home-world-controls]");
    await ui.locator("[data-world-places]").evaluate((e) => (e.open = true));
    await ui.locator('[data-world-destination="entrance"]').first().click();
    await ui.locator("[data-world-places]").evaluate((e) => (e.open = false));
    await mark("walk");
    await page.locator("[data-world-walk]").first().click();
    await page.waitForFunction(() => document.querySelector("[data-home-artifact-stage]")?.classList.contains("is-world-walking"), null, {
      timeout: 60000,
    });
    await mark("step");
    await page.keyboard.down("w");
    await page.waitForTimeout(1380);
    await page.keyboard.up("w");
    await mark("rest");
    await page.waitForTimeout(4600);
    await mark("end");
    const sample = await scene.evaluate((e) => {
      const { drawCalls, triangles, walk, frameTiming, avatarId, ecology, detail, furniture, loading } = e.getSceneEvidence();
      const { width, height, captures, active } = ecology.water.reflection;
      return {
        mirror: { width, height, captures, active, requested: detail.reflection },
        timings: loading.streamedDetails.timings,
        fineBytes: furniture.fineBytes,
        drawCalls,
        triangles,
        field: walk.field,
        distance: walk.distance,
        position: walk.position,
        avatarId,
        frameTiming,
        ...window.gate,
        seen: undefined,
      };
    });
    fs.writeFileSync(path.join(output, name + ".json"), JSON.stringify({ gpu, ready, errors, ...sample }));
    await page.screenshot({ path: path.join(output, name + ".png") });
    const timing = (tag) => sample.events.find(([t, label]) => label === tag)?.[0];
    const multi = sample.turns.filter((t) => t.count > 1 && t.ready && t.at <= timing("walking"));
    console.log(
      name,
      "trip",
      timing("walking") - timing("full"),
      "links",
      multi.length,
      "cheap",
      multi.filter((t) => t.cheap).length,
      "link-ms",
      Math.round(multi.reduce((s, t) => s + t.linked, 0)),
      "delay-ms",
      Math.round(multi.reduce((s, t) => s + (t.delay || 0), 0)),
      sample.field?.meshes,
      sample.distance,
      errors
    );
    assert.deepEqual(errors, []);
    assert(sample.duplicates === 0 && multi.length > 0);
    assert(sample.events.filter(([t, label]) => label.startsWith("attach:")).length >= 11);
    assert(timing("clicked") < timing("available") && timing("walking") > timing("clicked"));
    assert(sample.avatarId === "lizard" && sample.distance > 0);
    assert(sample.field.worker && sample.field.ready && sample.field.triangles > 0);
    assert(sample.mirror.active && sample.mirror.captures > 0);
    assert.deepEqual([sample.mirror.width, sample.mirror.height], sample.mirror.requested);
  } finally {
    await browser.close();
  }
}
run()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => {
    proxy.close();
    proxy.closeAllConnections();
  });
