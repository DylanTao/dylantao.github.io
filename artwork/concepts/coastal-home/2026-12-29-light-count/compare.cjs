// Author-only comparison. Route the inputs in isolated browser contexts, never write either cache.
const { chromium } = require("playwright");
const { coastalLightInputs, digest } = require(process.cwd() + "/bin/coastal_static_light_inputs.cjs");
const fs = require("node:fs/promises"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const root = process.cwd();
const base = new URL(process.env.COASTAL_BASE_URL || "http://127.0.0.1:8080/");
const out = path.resolve(process.env.OUT);
const views = {
  keys: [[-11.066, 1.078, 4.541], [-11.19, 0.908, 4.851], 48],
  side: [[-11.226, 1.014, 5.232], [-11.19, 0.908, 4.85], 42],
  desk: [[-10.35, 1.43, 5.9], [-11.16, 0.92, 4.85], 52],
  study: [[-9.34, 1.92, 6.3], [-11.2, 1.16, 4.8], 58],
};
// In the study, 66 rounded keys cost 12,408 faces for indirect light alone.
// Preserve the gaps and space bar by fitting one box per connected cap. This
// runs only on collection, after a cache miss. Never modify the drawn mesh.
async function trial(browser, { manifest, inputs, signature }, full) {
  const key = full ? "full" : "proxy",
    errors = [];
  console.log("preparing", key);
  const page = await browser.newPage({
    viewport: { width: 960, height: 600 },
    deviceScaleFactor: 1,
    timezoneId: "America/Los_Angeles",
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(195000);
  page.on("pageerror", (e) => errors.push(e.message));
  await page.clock.setFixedTime(new Date("2026-10-23T13:20:00-07:00"));
  const replacements = new Map([
    ["assets/js/home-scene/static-light-field.mjs", ["(mesh.staticLightProxy?.() || keycapLightProxy(mesh))", "mesh.staticLightProxy?.()"]],
  ]);
  const seen = new Set();
  assert(!manifest.staticLightFieldCache);
  await page.route(/\/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "application/javascript" }));
  await page.route("**/assets/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return route.continue();
    const file = decodeURIComponent(url.pathname.slice(base.pathname.length));
    if (file === "assets/models/home/manifest.json") return route.fulfill({ json: manifest });
    if (!Object.hasOwn(inputs.dependencies, file) && !file.startsWith("assets/js/home-scene/")) return route.continue();
    const filename = path.resolve(root, file);
    assert(filename.startsWith(path.join(root, "assets") + path.sep));
    if (replacements.has(file)) {
      const [before, after] = replacements.get(file);
      const source = await fs.readFile(filename, "utf8");
      assert.equal(source.split(before).length, 2);
      seen.add(file);
      return route.fulfill({ contentType: "text/javascript", body: full ? source.replace(before, after) : source });
    }
    return route.fulfill({ path: filename, ...(/\.m?js$/.test(file) ? { contentType: "text/javascript" } : {}) });
  });
  await page.goto(new URL("?scene-lab=1&look=realistic&sound=0&quality=standard", base).href, { waitUntil: "domcontentloaded" });
  const host = page.locator("[data-home-desk-scene]");
  await page.locator('[data-home-desk-mode="3d"]').click();
  await host.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => {
    const scene = document.querySelector("[data-home-desk-scene]"),
      field = scene?.getSceneEvidence?.().simulation?.lightField;
    return field?.ready || field?.error || scene?.dataset.sceneState === "failed";
  });
  const field = await host.evaluate((e) => e.getSceneEvidence().simulation.lightField);
  assert(field.ready && !field.cacheHit, JSON.stringify(field));
  assert.equal(seen.size, 1);
  const snapshot = await host.evaluate((e, s) => e.labScene.exportStaticLightSnapshot(s), digest(signature + key));
  const stats = snapshot.statistics;
  assert.equal(JSON.parse(snapshot.configuration).maxTriangles, 750000);
  assert.equal(stats.allocatedTriangles, stats.triangles);
  console.log(key, stats.sourceTriangles, stats.triangles, stats.bakeMs);
  await fs.writeFile(path.join(out, key + ".json"), JSON.stringify(snapshot));
  await page.locator("[data-world-fullscreen]").first().click();
  await page.locator("[data-world-avatar]").first().selectOption("lizard", { force: true });
  await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]").dataset.avatar === "lizard");
  await page
    .locator('[data-world-room="study"]')
    .first()
    .evaluate((el) => el.click());
  await page.waitForFunction(() => {
    const el = document.querySelector("[data-home-desk-scene]");
    el.labScene.requestFrame();
    const a = el.getSceneEvidence();
    return a.fullscreen && a.currentRoom === "study" && !a.traveling;
  });
  await page.addStyleTag({
    content:
      "button,[data-home-world-controls],[data-world-immersive-bar],.home-world-hint,.duh-companion,.home-world-crosshair{visibility:hidden!important}",
  });
  await page.waitForTimeout(2200);
  for (const [name, [eye, target, fov]] of Object.entries(views)) {
    const [x, y, z] = eye.map((n, i) => n - target[i]),
      radius = Math.hypot(x, y, z);
    const first = await host.evaluate(
      (e, pose) => {
        e.setLabCamera(pose);
        return e.getSceneEvidence().frames;
      },
      { target, yaw: Math.atan2(x, z), pitch: Math.asin(y / radius), radius, fov }
    );
    await page.waitForFunction((f) => {
      const el = document.querySelector("[data-home-desk-scene]");
      el.labScene.requestFrame();
      return el.getSceneEvidence().frames >= f + 3;
    }, first);
    await page.screenshot({ path: path.join(out, key + "-" + name + ".png") });
  }
  assert.deepEqual(errors, []);
  await page.context().close();
  return snapshot;
}
(async () => {
  await fs.mkdir(out, { recursive: true });
  const inputs = await coastalLightInputs(root);
  async function isolated(full) {
    const b = await chromium.launch({ args: process.platform === "win32" ? ["--use-angle=d3d11", "--ignore-gpu-blocklist"] : [] });
    try {
      return await trial(b, inputs, full);
    } finally {
      await b.close();
    }
  }
  const a = await isolated(false),
    b = await isolated(true);
  assert.equal((await coastalLightInputs(root)).signature, inputs.signature);
  assert(a.statistics.triangles + 11616 === b.statistics.triangles && b.statistics.triangles <= 750000);
  assert.deepEqual(a.probes, b.probes);
  const data = { source: inputs.signature, proxy: a.statistics, full: b.statistics, probes: a.probes.length };
  for (const key of ["transport", "moments"]) {
    const values = a[key],
      changes = new Set();
    assert.equal(values.length, b[key].length);
    let sum = 0,
      peak = 0,
      count = 0;
    for (let i = 0; i < values.length; i++) {
      const d = Math.abs(values[i] - b[key][i]);
      assert(Number.isFinite(d));
      sum += d;
      peak = Math.max(peak, d);
      if (d) {
        count++;
        changes.add(Math.floor((i * a.probes.length) / values.length));
      }
    }
    data[key] = { length: values.length, changed: count, probes: changes.size, peak, mean: sum / values.length };
  }
  const { PNG } = require("pngjs");
  data.images = {};
  for (const name of Object.keys(views)) {
    const read = async (key) => PNG.sync.read(await fs.readFile(path.join(out, key + "-" + name + ".png")));
    const first = await read("proxy"),
      second = await read("full");
    assert.equal(first.width, 960);
    assert.equal(first.height, 600);
    assert.equal(second.width, first.width);
    assert.equal(second.height, first.height);
    let changed = 0,
      peak = 0,
      sum = 0,
      low = 255,
      high = 0;
    for (let i = 0; i < first.data.length; i++) {
      if (i % 4 === 3) continue;
      low = Math.min(low, first.data[i]);
      high = Math.max(high, first.data[i]);
      const d = Math.abs(first.data[i] - second.data[i]);
      if (d) changed++;
      peak = Math.max(peak, d);
      sum += d;
    }
    assert(high - low > 80, "Check for a blank scene capture");
    data.images[name] = { changed, peak, mean: sum / (first.width * first.height * 3) };
  }
  console.log(JSON.stringify(data));
  await fs.writeFile(path.join(out, "result.json"), JSON.stringify(data, null, 2) + "\n");
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
