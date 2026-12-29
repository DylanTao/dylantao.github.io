const { chromium } = require("playwright");
const { readFileSync, writeFileSync, mkdirSync } = require("node:fs");
const { join, extname } = require("node:path");
const assert = require("node:assert/strict");
const read = (file) => readFileSync(join(__dirname, file), "utf8");
const curve = read("../2026-12-28-pacific-display/display.wgsl");
const shader = read("cliff.wgsl") + "\n" + curve.slice(curve.indexOf("fn display"), curve.indexOf("@fragment"));
assert(shader.includes("fn display"));
const out = process.env.OUT || ".jekyll-cache/cliff-light";
const probe = process.argv[2] === "probe";
const pilot = process.argv[2] === "pilot" || probe;
const eye = [10, -2.6, -29];
const target = [26, -3.1, -17];
const root = "http://127.0.0.1:8080";
async function measure(w, order, key) {
  const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11"] });
  try {
    const context = await browser.newContext();
    const errors = [];
    const p = await context.newPage();
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await context.route("**/*", (r) => {
      const url = new URL(r.request().url());
      if (url.origin !== root) return r.abort();
      if (url.pathname === "/") return r.fulfill({ contentType: "text/html", body: "<title>Sandstone</title>" });
      const file = url.pathname.slice(1);
      if (file === "draw.mjs") return r.fulfill({ body: read("draw.mjs"), contentType: "application/javascript" });
      if (!file.startsWith("assets/") || file.includes("..")) return r.abort();
      const type = { ".js": "application/javascript", ".mjs": "application/javascript", ".wasm": "application/wasm", ".glb": "model/gltf-binary" };
      return r.fulfill({ path: file, contentType: type[extname(file)] });
    });
    await p.goto(root);
    const { sheet, crops, ...result } = await p.evaluate(async (input) => (await import("/draw.mjs")).run(input), {
      shader,
      probe,
      w,
      pilot,
      order,
      eye,
      target,
    });
    const report = { browser: browser.version(), w, eye, target, errors, ...result };
    writeFileSync(join(out, key + ".webp"), Buffer.from(sheet, "base64"));
    writeFileSync(join(out, key + "-detail.png"), Buffer.from(crops, "base64"));
    writeFileSync(join(out, key + ".json"), JSON.stringify(report, null, 2) + "\n");
    console.log(
      key,
      report.vertices,
      report.triangles,
      result.timings.map((t) => [t.api, t.device, t.first, t.median]),
      result.metrics,
      result.change.mae
    );
    assert.deepEqual(errors, []);
    assert.equal(report.triangles, 128518);
    assert.equal(report.vertices, 70481);
    assert(result.change.mae > 5, "Light must change the picture");
    assert(
      result.metrics.every((m) => m.pass),
      "Coverage or colour threshold failed"
    );
    return result.hashes;
  } finally {
    await browser.close();
  }
}
(async () => {
  mkdirSync(out, { recursive: true });
  if (probe) {
    for (const w of [2560, 3840]) await measure(w, ["gl", "gpu"], w + "-probe");
    return;
  }
  if (pilot) return measure(1280, ["gl", "gpu"], "pilot");
  for (const w of [2560, 3840]) {
    const hashes = await measure(w, ["gl", "gpu"], w + "-first");
    assert.deepEqual(await measure(w, ["gpu", "gl"], w + "-repeat"), hashes);
  }
})();
