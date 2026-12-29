const { chromium } = require("playwright");
const { readFileSync, writeFileSync, mkdirSync } = require("node:fs");
const { join, extname } = require("node:path");
const assert = require("node:assert/strict");
const { PNG } = require("pngjs");
const read = (file) => readFileSync(join(__dirname, file), "utf8");
const old = (file) => read("../2026-12-28-cliff-light/" + file);
const rows = (file) =>
  old(file)
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((row) => row.split(","));
const out = process.env.OUT || ".jekyll-cache/cap-gpu";
const origin = "http://127.0.0.1:4348";
const save = (file, bytes) => writeFileSync(join(out, file), bytes, { flag: "wx" });
const points = rows("contacts.csv")
  .filter((row) => row[3] === "76")
  .map((row) => {
    const [w, u, v, x, y, z] = row.slice(0, 6).map(Number);
    return { w, u, v, x, y, z };
  });
assert.equal(points.length, 63);
const curve = read("../2026-12-28-pacific-display/display.wgsl");
const shader = old("cliff.wgsl") + "\n" + curve.slice(curve.indexOf("fn display"), curve.indexOf("@fragment"));

// Reuse the archived packing, renderer and acceptance criteria. Expose the
// helpers only in this browser and insert the production repair before packing.
const base = old("draw.mjs");
const hook = "scene.updateMatrixWorld(true);";
assert.equal(base.split(hook).length, 2);
assert(base.includes("async function load()"));
const source =
  base
    .replace("async function load()", "async function load(fixed)")
    .replace(hook, 'if(fixed && (!settleNorthCap(scene) || settleNorthCap(scene))) throw Error("Expected one repair");\n  ' + hook) +
  '\nimport { settleNorthCap } from "/assets/js/home-scene/north-cap.mjs";\nexport { T, load, lighting, webgl, webgpu, compare, sha256 };';
const modules = { "/cliff.mjs": source, "/sample.mjs": read("sample.mjs") };

async function capture(browser, w, isolated, fixed) {
  const page = await browser.newPage();
  const errors = [];
  const key = (isolated ? "cap" : w) + (fixed ? "-fixed" : "-raw");
  try {
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.route("**/*", (route) => {
      const { origin: host, pathname } = new URL(route.request().url());
      if (host !== origin) return route.abort();
      if (pathname === "/") return route.fulfill({ contentType: "text/html", body: "<title>North cap</title>" });
      if (modules[pathname]) return route.fulfill({ contentType: "application/javascript", body: modules[pathname] });
      const mime = { ".js": "application/javascript", ".mjs": "application/javascript", ".wasm": "application/wasm", ".glb": "model/gltf-binary" }[
        extname(pathname)
      ];
      if (!mime || !pathname.startsWith("/assets/") || pathname.includes("..")) return route.abort();
      return route.fulfill({ path: pathname.slice(1), contentType: mime });
    });
    await page.exposeFunction("saveFrame", (api, hour, data) => save(key + "-" + api + "-" + hour + ".png", Buffer.from(data, "base64")));
    await page.goto(origin);
    const result = await page.evaluate(async (input) => (await import("/sample.mjs")).sample(input), {
      w,
      isolated,
      fixed,
      shader,
      order: fixed ? ["gpu", "gl"] : ["gl", "gpu"],
      points: points.filter((p) => isolated || p.w === w),
    });
    save(key + ".json", JSON.stringify({ browser: browser.version(), errors, ...result }, null, 2) + "\n");
    console.log(
      key,
      result.samples.map((r) => r.metrics.over),
      result.samples.find((s) => s.hour === 19.5 && s.dz === 0).old,
      result.samples[0].inland
    );
    assert.deepEqual(errors, []);
    return result;
  } finally {
    await page.close();
  }
}

function check(raw, fixed) {
  assert.equal(raw.positions, fixed.positions);
  assert.notEqual(raw.indices, fixed.indices);
  const count = raw.isolated ? 63 : points.filter((p) => p.w === raw.w).length;
  assert.equal(raw.samples.length, fixed.samples.length);
  for (const [i, s] of fixed.samples.entries()) {
    const before = raw.samples[i];
    assert.deepEqual([s.eye, s.target, s.hour], [before.eye, before.target, before.hour]);
    assert(s.outliers && before.outliers, "Too many outliers for the coordinate check");
    const previous = new Set(before.outliers.map(String));
    assert(
      s.outliers.every((p) => previous.has(String(p))),
      "New outlier after repair"
    );
  }
  for (const result of [raw, fixed]) {
    if (!result.isolated) assert(result.dayChange > 5);
    for (const api of ["gl", "gpu"]) assert.equal(new Set(result.samples.map((s) => s.hash[api])).size, result.samples.length);
    for (const s of result.samples) {
      assert(s.metrics.pass, "Colour or coverage threshold");
      assert.equal(s.old.count, count);
      assert.equal(s.inland.count, count);
      for (const api of ["gl", "gpu"]) {
        if (result.fixed || s.dz === 0) assert.equal(s.old[api + "Covered"], result.fixed ? 0 : count, "Fold visibility");
        assert.equal(s.inland[api + "Covered"], count, "Inland control");
      }
      assert.equal(s.inland.over, 0);
      if (!result.isolated && !result.fixed && s.dz === 0) {
        for (const api of ["gl", "gpu"]) {
          const row = rows("runs.csv").find((r) => r[0] === result.w + "-first" && r[1] === api);
          assert.equal(s.hash[api], row[s.hour === 14 ? 5 : 6], "Archived control");
        }
        assert.equal(s.old.over, s.old.count);
      }
    }
  }
}

// Magnify one patch of the 4K view without filtering. The solid backing is
// only for the journal, after all readbacks have been measured.
function sheet() {
  const w = 480,
    h = 856;
  const image = new PNG({ width: 2 * w, height: h });
  for (const [i, name] of ["raw", "fixed"].entries()) {
    const src = PNG.sync.read(readFileSync(join(out, "3840-" + name + "-gpu-19.5.png")));
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const offset = 4 * ((860 + Math.floor(y / 4)) * src.width + 810 + Math.floor(x / 4));
        image.data.set(src.data[offset + 3] ? src.data.subarray(offset, offset + 4) : [33, 55, 69, 255], 4 * (y * image.width + i * w + x));
      }
  }
  save("comparison.png", PNG.sync.write(image));
}

(async () => {
  mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11"] });
  try {
    const results = [];
    for (const [w, isolated] of [
      [2560, true],
      [2560, false],
      [3840, false],
    ]) {
      const raw = await capture(browser, w, isolated, false);
      const fixed = await capture(browser, w, isolated, true);
      results.push([raw, fixed]);
    }
    sheet();
    for (const pair of results) check(...pair);
    console.log("All cap and full-frame checks passed");
  } finally {
    await browser.close();
  }
})();
