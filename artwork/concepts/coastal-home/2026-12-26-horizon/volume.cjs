// Standalone native WebGL timing of only the low-resolution light volume.
// Run in the site root with VISUAL_BASE_URL set to the preview that serves the candidate.
const { chromium } = require("playwright");
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const folder = path.resolve(".jekyll-cache/visual-qa/horizon");
const base = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080";
fs.mkdirSync(folder, { recursive: true });
const body = require("node:child_process").execFileSync("git", ["show", "516e79278:assets/js/home-scene/haze.mjs"], { encoding: "utf8" });
async function run() {
  const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const page = await browser.newPage({ viewport: { width: 480, height: 320 } });
    const mock = base + "/__haze_cost__";
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (e) => {
      if (e.type() === "error") errors.push(e.text().slice(0, 150));
    });
    await page.route(mock, (r) => r.fulfill({ contentType: "text/html", body: "<!doctype html><title>Light in the air</title>" }));
    const files = ["original", "current"];
    for (const key of files) {
      const source = key === "original" ? body : fs.readFileSync("assets/js/home-scene/haze.mjs", "utf8");
      await page.route("**/home-scene/load-" + key + ".mjs", (r) => r.fulfill({ contentType: "text/javascript", body: source }));
    }
    await page.goto(mock);
    const results = await page.evaluate(async (files) => {
      const THREE = await import("/assets/js/three.module.min.js");
      const { FullScreenQuad } = await import("/assets/js/vendor/three-r164/postprocessing/Pass.js");
      const renderer = new THREE.WebGLRenderer({ antialias: false });
      const gl = renderer.getContext(),
        ext = gl.getExtension("EXT_disjoint_timer_query_webgl2");
      const info = gl.getExtension("WEBGL_debug_renderer_info"),
        gpu = info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL);
      if (!ext) return { gpu, error: "No disjoint timer" };
      const scene = new THREE.Scene(),
        sun = new THREE.DirectionalLight();
      const depth = new THREE.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1);
      depth.needsUpdate = true;
      const side = 1024,
        data = new Uint8Array(side * side * 4);
      for (let i = 0; i < side * side; i++) data[4 * i + 3] = (i % side) >> 2;
      const shadow = new THREE.DataTexture(data, side, side);
      shadow.needsUpdate = true;
      const camera = new THREE.PerspectiveCamera(56, 1280 / 730, 0.05, 300);
      const atmo = { uniforms: { atmoHaze: { value: new THREE.Vector4(1 / 1400, 30, 0, 0) } } };
      const variants = {};
      for (const key of files) {
        const { createHaze } = await import("/assets/js/home-scene/load-" + key + ".mjs");
        const h = createHaze(atmo, scene, sun),
          material = h.programWarmup[1].material;
        const u = material.uniforms;
        u.hazeResolution.value.set(427, 244);
        u.hazeProjectionInverse.value.copy(camera.projectionMatrixInverse);
        u.hazeLight.value.set(0.52, 0.17, -0.84).normalize();
        u.tDepth.value = depth;
        u.hazeShadowMap.value = shadow;
        u.hazeShadowEnabled.value = 1;

        variants[key] = { h, u, draw: new FullScreenQuad(material) };
      }
      const target = new THREE.WebGLRenderTarget(427, 244, { type: THREE.HalfFloatType, depthBuffer: false });
      renderer.setRenderTarget(target);
      const samples = [],
        comparisons = [];
      for (const mode of ["sky", "wall", "walk", "coast-fog"]) {
        const exterior = mode === "coast-fog";
        let previous;
        for (const { u, draw } of Object.values(variants)) {
          u.hazeShadowMatrix.value.makeScale(0.02, 0.02, 0.015).setPosition(0.5, 0.5, mode === "wall" ? 0.48 : 0.58);
          u.hazeDust.value = exterior ? 0 : 0.035;
          u.hazeCameraWorld.value.makeTranslation(0.25, exterior ? 12 : 4.19, mode === "walk" ? 12.7 : 3.68);
          u.hazeMarch.value.set(mode === "wall" ? 4 : 285, exterior ? 24 : 18, 0, 0);
          u.hazeFog.value.set(exterior ? 1 : 0, -1.5, exterior ? 0.06 : 0, 0);
          for (let j = 0; j < 4; j++) draw.render(renderer);
          // RGB encode the exterior shadow factor, fog transmittance and sunlit fog.
          // Compare the half-float bit patterns, including rays that cross both media.
          const pixels = new Uint16Array(target.width * target.height * 4);
          renderer.readRenderTargetPixels(target, 0, 0, target.width, target.height, pixels);
          if (gl.getError() !== gl.NO_ERROR) throw new Error("Volume read failed");
          if (previous) {
            const changed = [0, 0, 0, 0],
              varying = [0, 0, 0, 0],
              max = [0, 0, 0, 0];
            for (let i = 0; i < pixels.length; i++) {
              if (previous[i] !== pixels[i]) changed[i % 4]++;
              if (pixels[i] !== pixels[i % 4]) varying[i % 4]++;
            }
            comparisons.push({ mode, changed, varying });
          }
          previous = pixels;
        }
        let disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT);
        const count = 24;
        for (let round = 0; round < 12; round++) {
          const ordered = round % 2 ? [...files].reverse() : files;
          const probes = [];
          for (const key of ordered) {
            const q = gl.createQuery();
            gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
            for (let j = 0; j < count; j++) variants[key].draw.render(renderer);
            gl.endQuery(ext.TIME_ELAPSED_EXT);
            probes.push([key, q]);
          }
          gl.flush();
          for (const [key, q] of probes) {
            const start = performance.now();
            while (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) {
              if (performance.now() - start > 8000) throw Error("Timer timeout");
              await new Promise((r) => requestAnimationFrame(r));
            }
            const dt = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6 / count;
            if (!disjoint && !gl.getParameter(ext.GPU_DISJOINT_EXT)) samples.push({ mode, key, round, dt });
            gl.deleteQuery(q);
          }
          disjoint = false;
        }
      }
      for (const { h, draw } of Object.values(variants)) {
        h.dispose();
        draw.dispose();
      }
      shadow.dispose();
      depth.dispose();
      target.dispose();
      renderer.dispose();
      return { gpu, samples, comparisons };
    }, files);
    assert.deepEqual(errors, []);
    assert.ok(!results.error, results.error);
    fs.writeFileSync(path.join(folder, "timing-" + files.join("-") + ".json"), JSON.stringify(results, null, 2));
    console.log(results.gpu);
    for (const { mode, changed, varying } of results.comparisons) {
      console.log(mode, "changed", changed, "varying", varying);
      assert.deepEqual(changed.slice(0, 3), [0, 0, 0]);
      if (mode === "coast-fog") {
        assert.equal(changed[3], 0);
        assert.ok(varying.slice(0, 3).every((n) => n > 0));
      } else assert.ok(varying[3] > 0 && changed[3] > 0);
    }
    for (const mode of new Set(results.samples.map((r) => r.mode)))
      for (const key of files) {
        const a = results.samples
          .filter((r) => r.mode === mode && r.key === key)
          .map((r) => r.dt)
          .sort((a, b) => a - b);
        assert.ok(a.length >= 10);
        const mid = (a[Math.floor((a.length - 1) / 2)] + a[Math.floor(a.length / 2)]) / 2;
        console.log(mode, key, a.length, mid.toFixed(4), a[Math.floor(a.length * 0.9)].toFixed(4));
      }
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
