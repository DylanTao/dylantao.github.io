const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const output = path.resolve(process.env.OUT);
const base = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080";
const file = process.argv[2] || "revision";

// Keep the same terrain in both visits. Only the preparation of finishes changes.
const controls = new Map();
if (process.argv[3]) controls.set("controller.mjs", fs.readFileSync(path.join(output, process.argv[3] + ".mjs"), "utf8").replaceAll("\r\n", "\n"));
const read = (name) => controls.get(name) || fs.readFileSync("assets/js/home-scene/" + name, "utf8").replaceAll("\r\n", "\n");
const pin = JSON.parse(fs.readFileSync(path.join("artwork/concepts/coastal-home/2026-12-24-room-views/steps-warm.json")))[0];
const controller = read("controller.mjs");
for (const point of [
  "programPending++;",
  "if (lift && wait) wholeHomeWarmup.ready = ready;",
  "function loadWalkDetail(onProgress) {",
  "function loadDestinationDetail(destination, timing = null) {",
  "async function prepareFinishes(changes) {",
  "applyDonor(material, donor);\n        ",
  "async function uploadTextures(materials) {",
  "renderer.initTexture(texture);",
])
  assert(controller.includes(point), point);
assert(controller.includes(pin.find));

const source = controller
  .replace(
    "async function prepareFinishes(changes) {",
    '$& window.mark?.("finish:"+changes.size+":"+Array.from(changes.values(),x=>x.meshes.size).join(","));'
  )
  .replace("applyDonor(material, donor);\n        ", "const t0=performance.now();$&")
  .replace("      } finally {\n        restore();", '        window.mark?.("submit:"+meshes.size+":"+Math.round((performance.now()-t0)*10)/10);\n$&')
  .replace("async function uploadTextures(materials) {", "$& const id=materials.length || materials.size; let sent=0;")
  .replace("renderer.initTexture(texture);", 'sent++; window.mark?.("copy:"+id); $&')
  .replace(
    "    }\n  }\n  // Materials already on screen",
    '    } if(sent) window.mark?.("copied:"+id+":"+sent);\n  }\n  // Materials already on screen'
  )
  .replace("  }\n\n  // Once the scene is drawing", 'window.mark?.("finished:"+changes.size);\n$&')
  .replace(pin.find, pin.replace)
  .replace("function loadDestinationDetail(destination, timing = null) {", '$&window.mark?.("detail:"+destination);')
  .replace("programPending++;", 'window.mark?.("programs:"+(roots?.length??"all"));programPending++;')
  .replace("if (lift && wait) wholeHomeWarmup.ready = ready;", 'window.mark?.("done:"+(roots?.length??"all")); $&')
  .replace("function loadWalkDetail(onProgress) {", '$&window.mark?.("warmup");');

async function run() {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu-rasterization"] });
  try {
    const page = await browser.newPage({
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 1,
    });
    const errors = [];
    page.on("requestfailed", (r) => console.log("miss", r.url().split("?")[0], r.failure()));
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text() + " " + m.location().url);
    });
    await page.clock.setFixedTime(new Date("2026-10-23T13:00:00-07:00"));
    await page.addInitScript(() => localStorage.setItem("coastal-home-visited", "1"));
    await page.route(/\/livereload\.js/, (route) => route.fulfill({ body: "", contentType: "text/javascript" }));
    await page.route(/\/assets\/js\/home-scene\/.*\.mjs/, (route) => {
      const url = new URL(route.request().url()),
        name = url.pathname.split("home-scene/")[1];
      if (url.origin !== base || !fs.existsSync("assets/js/home-scene/" + name)) return route.continue();
      let body = name === "controller.mjs" ? source : read(name);
      if (name === "program-warmup.mjs")
        body = body
          .replace("renderer.compile(root, camera, scene)", "(window.gate && window.gate.compiles++,renderer.compile(root, camera, scene))")
          .replace(
            "ready.getUniforms();",
            "if(window.gate) {gate.links++;if(window.resolvedLinks.has(ready))gate.repeated++;window.resolvedLinks.add(ready);}ready.getUniforms();"
          );
      return route.fulfill({ body, contentType: "text/javascript" });
    });
    await page.goto(base + "/?sound=0&look=realistic&detail-timing=1", { waitUntil: "domcontentloaded" });
    const start = Date.now();
    await page.locator('[data-home-desk-mode="3d"]').click();
    const scene = page.locator("[data-home-desk-scene]");
    await scene.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 240000 });
    const ready = Date.now() - start;
    console.log("ready", ready);
    await scene.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1500);

    const gpu = await scene.evaluate((e) => {
      const gl = e.querySelector("canvas").getContext("webgl2");
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      window.resolvedLinks = new WeakSet();
      window.gate = { events: [], links: 0, repeated: 0, compiles: 0 };
      const start = performance.now();
      window.mark = (tag) => gate.events.push([Math.round(performance.now() - start), tag]);
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "unknown";
    });
    const mark = (name) => page.evaluate((name) => mark(name), name);
    await page.evaluate(() => {
      let last = performance.now();
      (function tick() {
        const now = performance.now();
        if (now - last > 100) window.mark("gap:" + Math.round(now - last));
        last = now;
        requestAnimationFrame(tick);
      })();
    });
    await mark("full");
    await page.locator("[data-world-fullscreen]").first().click();
    await mark("dest");
    const ui = page.locator("[data-home-world-controls]");
    await ui.locator("[data-world-places]").evaluate((e) => (e.open = true));
    await ui.locator('[data-world-destination="entrance"]').first().click();
    await ui.locator("[data-world-places]").evaluate((e) => (e.open = false));
    await mark("walk");
    const enter = Date.now();
    await page.locator("[data-world-walk]").first().click();
    await page.waitForFunction(() => document.querySelector("[data-home-artifact-stage]")?.classList.contains("is-world-walking"), null, {
      timeout: 60000,
    });
    const walk = Date.now() - enter;
    await mark("step");
    await page.keyboard.down("w");
    await page.waitForTimeout(1380);
    await page.keyboard.up("w");
    await mark("rest");

    await page.waitForTimeout(4600);
    await mark("end");
    const sample = await scene.evaluate((e) => {
      const { drawCalls, triangles, walk, frameTiming, avatarId, ecology, detail, furniture } = e.getSceneEvidence();
      const { width, height, captures, active } = ecology.water.reflection;
      const mirror = { width, height, captures, active, requested: detail.reflection };
      return {
        mirror,
        timings: e.getSceneEvidence().loading.streamedDetails.timings,
        fineBytes: furniture.fineBytes,
        shown: furniture.placed.map((p) => p.shown),
        drawCalls,
        triangles,
        distance: walk.distance,
        position: walk.position,
        avatarId,
        frameTiming,
        ...window.gate,
      };
    });
    fs.writeFileSync(path.join(output, file + ".json"), JSON.stringify({ gpu, ready, walk, errors, ...sample }));
    await page.screenshot({ path: path.join(output, file + ".png") });
    console.log(gpu, sample.mirror, sample.events, sample.drawCalls, sample.position, sample.frameTiming, [sample.links, sample.repeated], errors);
    assert(errors.length === 0);
    assert(Object.values(sample.timings).length >= 11);
    assert(sample.events.some((x) => x[1].startsWith("finished:")));
    assert(sample.avatarId === "lizard" && sample.distance > 0 && sample.links > 0 && sample.compiles > 0);
    if (!controls.has("program-warmup.mjs")) assert.equal(sample.repeated, 0);
    assert(sample.mirror.active && sample.mirror.captures > 0);
    assert.deepEqual([sample.mirror.width, sample.mirror.height], sample.mirror.requested);
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
