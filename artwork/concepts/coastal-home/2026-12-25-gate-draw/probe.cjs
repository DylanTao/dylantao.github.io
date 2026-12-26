const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const output = path.resolve(".jekyll-cache/visual-qa/gate-draw");
const base = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080";
const file = process.argv[2] || "profile";
const profile = file.startsWith("profile");
const controls = new Map();
if (file.includes("base") || file === "profile1")
  for (const name of ["uniform-cache.mjs", "static-light-field.mjs", "light-installations.mjs"]) {
    controls.set(name, require("node:child_process").execFileSync("git", ["show", "70b197adc:assets/js/home-scene/" + name], { encoding: "utf8" }));
  }
const read = (name) => controls.get(name) || fs.readFileSync("assets/js/home-scene/" + name, "utf8").replaceAll("\r\n", "\n");
const pin = JSON.parse(fs.readFileSync(path.join(__dirname, "../2026-12-24-room-views/steps-warm.json")))[0];
const controller = read("controller.mjs");
assert(controller.includes(pin.find));
let source = controller.replace(pin.find, pin.replace);
if (profile) {
  source = source.replace(
    "container.labScene = { scene, sun, settings",
    "container.labScene = { get renderer(){return renderer;}, scene, sun, settings"
  );
  for (const [key, tag] of [
    ["const submitStart = performance.now()", "begin"],
    ["cliffLift?.update(frameDelta);", "camera"],
    ["if (moving) pacific?.update(elapsed, delta);", "actors"],
    ["renderer.info.reset();\n    // Animation and placement", "world"],
    ["scene.matrixWorldAutoUpdate = false;\n    try {\n      withoutContactLighting", "matrices"],
    ["const exposureRoom = config?.rooms.find", "mirrors"],
    ["walkPresence?.withoutHead(() => {\n        if (style", "beforeDraw"],
    ["scene.matrixWorldAutoUpdate = autoUpdate;\n      if (camera.far", "draw"],
    ["sceneDissolve?.frameDrawn();", "end"],
  ]) {
    assert(source.includes(key), key);
    source = source.replace(key, 'window.track?.("' + tag + '");\n    ' + key);
  }
}
async function run() {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu-rasterization"] });
  try {
    const page = await browser.newPage({
      viewport: file.startsWith("wide") ? { width: 1920, height: 1080 } : { width: 1440, height: 900 },
      deviceScaleFactor: 1,
    });
    if (file === "screens") await page.emulateMedia({ reducedMotion: "reduce" });
    const errors = [];
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.clock.setFixedTime(new Date("2026-10-23T13:00:00-07:00"));
    await page.addInitScript(() => localStorage.setItem("coastal-home-visited", "1"));
    await page.route(/\/livereload\.js/, (route) => route.fulfill({ body: "", contentType: "text/javascript" }));
    await page.route(/\/assets\/js\/home-scene\/.*\.mjs/, (route) => {
      const url = new URL(route.request().url()),
        name = url.pathname.split("home-scene/")[1];
      if (url.origin !== base || !fs.existsSync("assets/js/home-scene/" + name)) return route.continue();
      return route.fulfill({ body: name === "controller.mjs" ? source : read(name), contentType: "text/javascript" });
    });
    await page.goto(base + "/?scene-lab=1&sound=0&look=realistic", { waitUntil: "domcontentloaded" });
    const start = Date.now();
    await page.locator('[data-home-desk-mode="3d"]').click();
    const scene = page.locator("[data-home-desk-scene]");
    await scene.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 240000 });
    const ready = Date.now() - start;
    console.log("ready", ready);
    await scene.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1500);
    if (file === "screens") return await require("../2026-12-25-gate/screens.cjs")(page, scene, output, errors);
    const session = await page.context().newCDPSession(page);
    if (profile) {
      await session.send("Profiler.enable");
      await session.send("Profiler.start");
    }
    await page.evaluate((pass) => (window.profileMaterialPass = pass), file === "profile1" ? 0 : 1440);
    const gpu = await scene.evaluate((e, trace) => {
      const gl = e.querySelector("canvas").getContext("webgl2");
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      window.gate = { counts: {}, materials: {}, events: [], frames: [], blocks: [], calls: [], parts: [] };
      const t0 = performance.now();
      const t = () => +(performance.now() - t0).toFixed(2);
      window.mark = (label) => gate.events.push([t(), label]);
      if (trace) {
        const renderer = e.labScene.renderer;
        const materialPass = window.profileMaterialPass;
        const draw = renderer.renderBufferDirect;
        let mesh = null;
        let material = null;
        let instances = null;
        let pass = 0;
        renderer.renderBufferDirect = function (camera, scene, geometry, m, object, ...rest) {
          mesh = object.name || object.parent?.name || object.type;
          material = m.name || m.type;
          instances = object.count;
          pass = this.getRenderTarget()?.width || 0;
          if (gate.observe) {
            const k = [pass, m.type, m.transmission > 0 ? "glass" : "regular"].join("/");
            gate.counts[k] = (gate.counts[k] || 0) + 1;
            if (pass === materialPass) {
              const j = [m.id, m.name || m.type, object.parent?.name || "", object.type].join("/");
              gate.materials[j] = (gate.materials[j] || 0) + 1;
            }
          }
          return draw.call(this, camera, scene, geometry, m, object, ...rest);
        };
        window.track = (name) => {
          gate.parts.push([t(), name]);
          if (name === "end" && gate.observe) gate.observe--;
        };
        for (const key of [
          "getProgramInfoLog",
          "getProgramParameter",
          "getUniformLocation",
          "linkProgram",
          "compileShader",
          "getShaderParameter",
          "bufferData",
          "texImage2D",
          "readPixels",
          "getError",
          "createProgram",
        ]) {
          const fn = gl[key].bind(gl);
          gl[key] = (...args) => {
            const ts = t();
            const value = fn(...args);
            const duration = t() - ts;
            if (duration > 8)
              gate.calls.push([ts, key, +duration.toFixed(1), { mesh, material, instances, pass }, new Error().stack?.split("\n").slice(2, 7)]);
            return value;
          };
        }
      }
      new PerformanceObserver((list) =>
        list.getEntries().forEach((e) => {
          if (e.duration > 110)
            gate.blocks.push([
              Math.round(e.startTime - t0),
              Math.round(e.duration),
              ...(e.scripts || []).map((s) => [s.sourceFunctionName, s.sourceURL?.split("/").at(-1), Math.round(s.duration)]),
            ]);
        })
      ).observe({ type: "long-animation-frame" });
      requestAnimationFrame(function sample() {
        gate.frames.push(t());
        requestAnimationFrame(sample);
      });
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "unknown";
    }, profile);
    const mark = (name) => page.evaluate((name) => mark(name), name);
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
    await page.evaluate(() => (gate.observe = 15));
    await page.waitForTimeout(4600);
    await mark("end");
    if (profile) {
      const { profile: p } = await session.send("Profiler.stop");
      fs.writeFileSync(path.join(output, file + ".cpuprofile"), JSON.stringify(p));
    }
    const sample = await scene.evaluate((e) => {
      const { drawCalls, triangles, walk, frameTiming, avatarId, ecology, detail } = e.getSceneEvidence();
      const { width, height, captures, active } = ecology.water.reflection;
      const mirror = { width, height, captures, active, requested: detail.reflection };
      return { mirror, drawCalls, triangles, distance: walk.distance, position: walk.position, avatarId, frameTiming, ...window.gate };
    });
    fs.writeFileSync(path.join(output, file + ".json"), JSON.stringify({ gpu, ready, walk, errors, ...sample }));
    console.log(gpu, sample.mirror, sample.events, sample.drawCalls, sample.position, sample.frameTiming, errors);
    assert(errors.length === 0);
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
