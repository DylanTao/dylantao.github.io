const { chromium } = require("playwright");
const fs = require("node:fs"),
  assert = require("node:assert/strict"),
  { PNG } = require("pngjs");
const { pinArrivalAvatar } = require("../../../../bin/coastal_probe_avatar.cjs");
const base = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080/";
const out = ".jekyll-cache/visual-qa/duvet";
const candidate = fs.readFileSync(out + "/normals.mjs", "utf8");
const result = { windows: [], errors: [] };
function instrument(source, name) {
  if (name === "routine.mjs") return pinArrivalAvatar(source, "lizard");
  if (name === "controller.mjs") {
    const match = source.match(/else (\w+)\.render\((\w+),(\w+)\)/);
    assert(match);
    const call = /if\(\w+\.dataset\.animation==="sleep"\|\|\w+\.size\)breatheBedding\(\w+,\w+\);/g;
    assert.equal(source.match(call)?.length, 1);
    return source.replace(
      call,
      "globalThis.bench.renderer=" +
        match[1] +
        ";globalThis.bench.world=" +
        match[2] +
        ";globalThis.bench.camera=" +
        match[3] +
        ";globalThis.bench.begin();$&globalThis.bench.end();"
    );
  }
  const pattern = /updateDuvetNormals\((\w+\.geometry)\);/g;
  assert.equal(candidate.match(pattern)?.length, 2);
  return candidate.replace(pattern, "globalThis.bench.update($1,updateDuvetNormals);");
}
(async () => {
  const browser = await chromium.launch({ args: process.platform === "win32" ? ["--use-angle=d3d11", "--ignore-gpu-blocklist"] : [] });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
      timezoneId: "America/Los_Angeles",
      deviceScaleFactor: 1,
      reducedMotion: "no-preference",
    });
    page.setDefaultTimeout(90000);
    page.on("pageerror", (e) => result.errors.push(e.message));
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url()),
        name = url.pathname.split("/").pop();
      if (url.origin !== new URL(base).origin) return route.abort();
      if (!["controller.mjs", "routine.mjs", "bedding-breath.mjs"].includes(name)) return route.continue();
      const response = await route.fetch(),
        source = await response.text();
      if (name === "bedding-breath.mjs") {
        const zip = (text) => require("node:zlib").gzipSync(text, { level: 8 }).length;
        result.transfer = { served: zip(source), candidate: zip(candidate) };
      }
      return route.fulfill({ response, body: instrument(source, name) });
    });
    await page.addInitScript(() => {
      const Native = Date,
        fixed = Native.parse("2026-10-15T05:00:00-07:00");
      window.Date = new Proxy(Native, {
        construct(t, a) {
          return new Native(...(a.length ? a : [fixed]));
        },
        get(t, key) {
          return key === "now" ? () => fixed : t[key];
        },
      });
      window.bench = {
        mode: "stock",
        rows: [],
        calls: 0,
        begin() {
          this.normalTime = null;
          this.start = performance.now();
        },
        update(geometry, packed) {
          this.geometry = geometry;
          this.packed = packed;
          const t = performance.now();
          if (this.mode === "stock") geometry.computeVertexNormals();
          else packed(geometry);
          this.normalTime = performance.now() - t;
          this.calls++;
        },
        end() {
          const cover = performance.now() - this.start;
          if (this.normalTime !== null) this.rows.push({ cover, normal: this.normalTime });
        },
        compare() {
          const g = this.geometry,
            n = g.attributes.normal.array,
            candidate = n.slice();
          g.computeVertexNormals();
          let max = 0;
          for (let i = 0; i < n.length; i++) max = Math.max(max, Math.abs(n[i] - candidate[i]));
          return { max, vertices: g.attributes.position.count, index: g.index.array.constructor.name, triangles: g.index.count / 3 };
        },
      };
    });
    await page.goto(base, { waitUntil: "load" });
    await page.locator('[data-home-desk-mode="3d"]').click();
    const el = page.locator("[data-home-desk-scene]");
    await el.scrollIntoViewIfNeeded();
    await page.waitForFunction(
      () => window.bench.calls > 20 && document.querySelector("[data-home-desk-scene]").dataset.sceneState === "ready",
      null,
      { timeout: 120000 }
    );
    result.environment = await el.evaluate((element) => {
      const { currentRoom, avatarId } = element.getSceneEvidence();
      const gl = window.bench.renderer.getContext(),
        gpu = gl.getExtension("WEBGL_debug_renderer_info");
      return { currentRoom, avatarId, activity: element.dataset.animation, gpu: gpu && gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL) };
    });
    console.log(result.environment);
    assert.equal(result.environment.activity, "sleep");
    assert.equal(result.environment.avatarId, "lizard");
    for (const [i, mode] of ["stock", "packed", "stock", "packed", "packed", "stock", "packed", "stock", "stock", "packed"].entries()) {
      const t = await page.evaluate((mode) => {
        window.bench.rows = [];
        window.bench.mode = mode;
        return performance.now();
      }, mode);
      await page.waitForTimeout(i < 2 ? 2500 : 4000);
      const sample = await page.evaluate((t) => ({ ms: performance.now() - t, rows: window.bench.rows, parity: window.bench.compare() }), t);
      assert.equal(sample.parity.max, 0);
      result.windows.push({ mode, warm: i < 2, ...sample });
      console.log(mode, sample.rows.length, sample.parity);
    }
    // Draw both variants through the same renderer, camera, shadows and lights in a single task.
    // Use a direct scene draw to leave out the history-dependent temporal filter.
    const captures = await page.evaluate(() => {
      const { geometry, renderer, world, camera, packed } = window.bench;
      const draw = () => {
        renderer.setRenderTarget(null);
        renderer.render(world, camera);
        return renderer.domElement.toDataURL();
      };
      geometry.computeVertexNormals();
      draw();
      const stock = draw();
      packed(geometry);
      const fast = draw();
      return { stock, fast };
    });
    const images = Object.entries(captures).map(([name, url]) => {
      const bytes = Buffer.from(url.split(",")[1], "base64");
      fs.writeFileSync(out + "/" + name + ".png", bytes);
      return PNG.sync.read(bytes);
    });
    const [a, b] = images;
    let changed = 0;
    for (let i = 0; i < a.data.length; i += 4) if (a.data.readUInt32LE(i) !== b.data.readUInt32LE(i)) changed++;
    result.render = { width: a.width, height: a.height, changed };
    const previous = await page.evaluate(() => window.bench.calls);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.waitForTimeout(1200);
    result.reset = await page.evaluate((previous) => ({ calls: window.bench.calls - previous, ...window.bench.compare() }), previous);
    assert.equal(result.reset.max, 0);
    assert(result.reset.calls > 0);
    assert.equal(changed, 0);
    assert.deepEqual(result.errors, []);
    result.passed = true;
  } finally {
    fs.writeFileSync(out + "/comparison.json", JSON.stringify(result, null, 2));
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
