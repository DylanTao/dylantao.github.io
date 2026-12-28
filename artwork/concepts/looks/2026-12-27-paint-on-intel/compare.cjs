// Compare the two ordinary brush materials inside one render pass. The scene,
// leaves and camera are shared. No change to site or system GPU preferences.
const { chromium } = require("playwright");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const [out, luid, quality = "high", reverse = "0"] = process.argv.slice(2);
const root = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080";
const file = "assets/js/home-scene/paint-strokes.mjs";
const old = execFileSync("git", ["show", "ba6668602^:" + file], { encoding: "utf8" });
const current = fs.readFileSync(file, "utf8").replaceAll("\r", "");
const vertex = "const vertexShader = ",
  field = "// The sky and the sea are painted too";
assert.ok(old.indexOf(field) > old.indexOf(vertex) && old.includes(vertex));
const before = old
  .slice(old.indexOf(vertex), old.indexOf(field))
  .replace(vertex, "const originalVertex = ")
  .replace("const fragmentShader = ", "const originalFragment = ");
function inject(source, key, part) {
  if (source.split(key).length !== 2) throw Error("Unexpected hook " + key);
  return source.replace(key, () => part + key);
}
let trial = inject(current, vertex, before + "\n");
trial = inject(
  trial,
  "const floraUniforms = {",
  `
 const alternative = material.clone();
 alternative.vertexShader = originalVertex(glsl);
 alternative.fragmentShader = originalFragment(glsl);
 alternative.uniforms = uniforms;
 `
);
trial = inject(
  trial,
  "mesh.visible = shown(source);",
  `
 if(entries===painted) {
  mesh.material=window.keepWall?material:alternative;
  if(fine)fine.material=mesh.material;
  window.drawingWall=window.keepWall;
 }
 `
);
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, "trial.mjs"), trial);
execFileSync(process.execPath, ["--check", path.join(out, "trial.mjs")]);
async function run(browser) {
  const errors = [],
    warnings = [];
  const page = await browser.newPage({ viewport: { width: 1024, height: 650 }, reducedMotion: "reduce" });
  await page.clock.setFixedTime(new Date("2026-12-10T12:00:00-08:00"));
  await page.addInitScript(() => {
    try {
      localStorage.setItem("coastal-home-first-arrival", "1");
      window.keepWall = true;
    } catch {}
  });
  await page.route(/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "application/javascript" }));
  await page.route(/\/paint-strokes\.mjs(\?.*)?$/, (r) => r.fulfill({ body: trial, contentType: "application/javascript" }));
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" || /Shader Error|VALIDATE_STATUS false|CONTEXT_LOST/.test(m.text())) errors.push(m.text().slice(0, 650));
    else if (m.text().includes("WebGLProgram")) warnings.push(m.text().slice(0, 1100));
  });
  await page.goto(root + "/?scene-lab=1&sound=0&look=paint&quality=" + quality, { waitUntil: "domcontentloaded" });
  const scene = page.locator("[data-home-desk-scene]"),
    ui = page.locator("[data-home-world-controls]");
  await page.locator('[data-home-desk-mode="3d"]').click();
  await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 150000 });
  const gpu = await scene.evaluate((e) => {
    const gl = e.querySelector("canvas.home-desk-corner-canvas").getContext("webgl2");
    return gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
  });
  console.log(gpu);
  assert.match(gpu, /Intel.*UHD Graphics 770/);
  const visit = async (id) => {
    await ui.locator("[data-world-lab]").evaluate((e) => (e.open = true));
    await ui
      .locator('[data-world-room="' + id + '"]')
      .first()
      .evaluate((el) => el.click());
    await ui.locator("[data-world-lab]").evaluate((e) => (e.open = false));
    await page.waitForFunction(
      (id) => {
        const e = document.querySelector("[data-home-desk-scene]"),
          ev = e.getSceneEvidence();
        e.labScene.requestFrame();
        return ev.currentRoom === id && !ev.traveling;
      },
      id,
      { timeout: 75000 }
    );
  };
  await visit("overview");
  await ui.locator("[data-world-time]").evaluate((i) => {
    i.value = "855";
    for (const k of ["input", "change"]) i.dispatchEvent(new Event(k, { bubbles: true }));
  });
  await scene.scrollIntoViewIfNeeded();
  await page.locator("[data-world-fullscreen]").first().click();
  await page.waitForTimeout(3200);
  const result = { gpu, errors, warnings, quality, reverse, rooms: {} };
  for (const id of reverse === "0" ? ["lounge", "overview", "study"] : ["study", "overview", "lounge"]) {
    await visit(id);
    await page.waitForFunction(
      (id) => {
        const e = document.querySelector("[data-home-desk-scene]"),
          v = e.getSceneEvidence();
        e.labScene.requestFrame();
        return (
          v.fullscreen &&
          v.currentRoom === id &&
          v.daylight.minute === 855 &&
          !v.traveling &&
          v.simulation.lightField?.ready &&
          e.dataset.drawing === "paint"
        );
      },
      id,
      { timeout: 80000 }
    );
    await page.waitForTimeout(1850);
    const tag = await page.addStyleTag({
      content:
        "[data-home-world-controls],[data-world-immersive-bar],.home-world-hint,.duh-companion,.home-world-crosshair,[data-world-cue],.home-world-status,.theme-toggle,[data-theme-toggle],#navbar,header.header,.navbar{visibility:hidden!important}",
    });
    for (const keep of [false, true, false, true]) {
      await scene.evaluate((e, v) => {
        window.keepWall = v;
        e.labScene.requestFrame();
      }, keep);
      await page.waitForTimeout(650);
      if ((await page.evaluate(() => window.drawingWall)) !== keep) console.log("ERRORS", errors.slice(0, 3));
      assert.equal(await page.evaluate(() => window.drawingWall), keep);
      await page.screenshot({ path: path.join(out, id + (keep ? "-after" : "-before") + ".png") });
    }
    for (const pan of id === "lounge" ? [false, true] : [false]) {
      const label = id + (pan ? "-turn" : "");
      console.log("Start", label, new Date().toISOString());
      const perf = await scene.evaluate(
        async (e, { pan, reverse }) => {
          const gl = e.querySelector("canvas.home-desk-corner-canvas").getContext("webgl2");
          const ext = gl.getExtension("EXT_disjoint_timer_query_webgl2");
          if (!ext) throw Error("no GPU timers");
          const p = e.labScene.printLook,
            pass = p.pass,
            old = pass.render,
            queue = [],
            samples = [],
            start = performance.now();
          let index = 0;
          gl.getParameter(ext.GPU_DISJOINT_EXT);
          const n = 80;
          pass.render = function (...args) {
            if (index >= n || queue.length >= 6 || gl.getQuery(ext.TIME_ELAPSED_EXT, gl.CURRENT_QUERY)) return old.apply(this, args);
            const keep = (index % 4 === 0 || index % 4 === 3) !== reverse;
            window.keepWall = keep;
            const q = gl.createQuery(),
              wall = performance.now(),
              yaw = e.getSceneEvidence().cameraOrbit.yaw;
            gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
            try {
              return old.apply(this, args);
            } finally {
              gl.endQuery(ext.TIME_ELAPSED_EXT);
              if (window.drawingWall !== keep) throw Error("material selection missed");
              queue.push({ keep, wall, yaw, index: index++, q });
            }
          };
          try {
            while (samples.length < n && performance.now() - start < 175000) {
              if (pan)
                e.setLabCamera({
                  target: [0.55, 0.67, 7.45],
                  yaw: 3.18 + 0.04 * (1 - Math.cos((index * Math.PI) / 32)),
                  pitch: 0.34,
                  radius: 5.8,
                  fov: 40,
                  free: false,
                });
              e.labScene.requestFrame();
              await new Promise(requestAnimationFrame);
              if (gl.isContextLost() || gl.getParameter(ext.GPU_DISJOINT_EXT)) throw Error("counter unavailable");
              while (queue.length && gl.getQueryParameter(queue[0].q, gl.QUERY_RESULT_AVAILABLE)) {
                const { q, ...datum } = queue.shift();
                const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
                gl.deleteQuery(q);
                samples.push({ ...datum, ms });
              }
            }
          } finally {
            pass.render = old;
            window.keepWall = true;
          }
          if (samples.length !== n || samples.some((s) => !(s.ms > 0))) throw Error("partial timers " + samples.length + " " + index + " submitted");
          const stats = (keep) => {
            const a = samples
              .slice(16)
              .filter((r) => r.keep === keep)
              .map((r) => r.ms)
              .sort((a, b) => a - b);
            return [a.length, (a[15] + a[16]) / 2, a[30]];
          };
          return { before: stats(false), after: stats(true), size: p.material.uniforms.printResolution.value.toArray(), samples };
        },
        { pan, reverse: reverse !== "0" }
      );
      console.log(label, perf.size, perf.before, perf.after);
      result.rooms[label] = perf;
      fs.writeFileSync(path.join(out, "report.json"), JSON.stringify(result, null, 2));
    }
    if (id === "lounge") {
      await scene.evaluate((e) => e.setLabCamera({ target: [0.55, 0.67, 7.45], yaw: 3.18, pitch: 0.34, radius: 5.8, fov: 40, free: false }));
      await page.waitForTimeout(1000);
      await page.evaluate(() => siteArt.set("realistic", false));
      await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]").dataset.drawing === "realistic", null, { timeout: 40000 });
      await page.waitForTimeout(3000);
      await page.screenshot({ path: path.join(out, "reference.png") });
      await page.evaluate(() => siteArt.set("paint", false));
      await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]").dataset.drawing === "paint", null, { timeout: 40000 });
      await page.waitForTimeout(3000);
    }
    await tag.evaluate((t) => t.remove());
  }
  fs.writeFileSync(path.join(out, "report.json"), JSON.stringify(result, null, 2));
  assert.deepEqual(errors, []);
}
(async () => {
  const browser = await chromium.launch({
    args: ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu-rasterization", "--use-adapter-luid=" + luid],
  });
  try {
    await run(browser);
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
