const { chromium } = require("playwright");
const { readFileSync, writeFileSync, mkdirSync, existsSync } = require("node:fs");
const { join, extname } = require("node:path");
const assert = require("node:assert/strict");
const here = (file) => readFileSync(join(__dirname, file), "utf8");
const root = "http://127.0.0.1:8080";
const source = process.env.DIAGNOSE;
const out = process.env.OUT;
assert(out && !existsSync(out), "OUT must be a fresh directory");
mkdirSync(out, { recursive: true });
const coherent = process.argv.includes("--coherent-gl");
const pilot = process.argv.includes("--pilot");

async function trial(w, order) {
  const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11"] });
  try {
    const key = w + "-" + order[0],
      context = await browser.newContext(),
      errors = [];
    const page = await context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await context.route("**/*", async (r) => {
      const url = new URL(r.request().url());
      if (url.origin !== root) return r.abort();
      if (url.pathname === "/") return r.fulfill({ contentType: "text/html", body: "<title>Wind and waves</title>" });
      const file = url.pathname.slice(1);
      const type = { ".mjs": "application/javascript", ".js": "application/javascript", ".json": "application/json" }[extname(file)];
      if (file === "draw.mjs" || file === "surface.mjs") return r.fulfill({ body: here(file), contentType: type });
      if (!file.startsWith("assets/") || file.includes("..") || !type || !existsSync(file)) {
        console.warn("Blocked", file);
        return r.abort();
      }
      return r.fulfill({ path: file, contentType: type });
    });
    await page.exposeFunction("capture", (name, data) => writeFileSync(join(out, key + "-" + name), Buffer.from(data, "base64")));
    await page.goto(root + (coherent ? "?coherent" : ""));
    if (source) {
      const { id, at, gl, gpu } = JSON.parse(readFileSync(join(source, key + ".json"))).summary.worst;
      const result = await page.evaluate(async (args) => (await import("/draw.mjs")).diagnose(args), { w, id, at, shader: here("waves.wgsl") });
      console.log(JSON.stringify(result));
      assert.deepEqual(errors, []);
      if (!coherent) assert.equal(result.gl.red, gl[0]);
      assert.equal(result.gpu.red, gpu[0]);
      return result;
    }
    const result = await page.evaluate(async (args) => (await import("/draw.mjs")).run(args), { w, order, pilot, shader: here("waves.wgsl") });
    const report = { key, coherent, browser: browser.version(), errors, ...result };
    writeFileSync(join(out, key + ".json"), JSON.stringify(report, null, 2) + "\n");
    console.log(
      key,
      errors,
      report.timings.map((t) => [t.api, t.first, t.warm.median]),
      report.summary
    );
    assert.deepEqual(errors, []);
    assert.equal(report.triangles, 51200);
    assert.equal(report.vertices, 25921);
    return report;
  } finally {
    await browser.close();
  }
}

(async () => {
  if (source) {
    const diagnostics = [];
    for (const w of [1280, 2560, 3840]) diagnostics.push(await trial(w, ["gl"]));
    writeFileSync(join(out, "diagnostics.json"), JSON.stringify(diagnostics, null, 2) + "\n");
    return;
  }
  const reports = [];
  for (const w of pilot ? [960] : [1280, 2560, 3840]) {
    for (const order of pilot
      ? [["gl", "gpu"]]
      : [
          ["gl", "gpu"],
          ["gpu", "gl"],
        ]) {
      reports.push(await trial(w, order));
    }
  }
  for (const report of reports) assert.deepEqual(report.inputs, reports[0].inputs);
  const compact = reports.map(({ records, ...x }) => x);
  writeFileSync(join(out, "results.json"), JSON.stringify(compact, null, 2) + "\n");
  assert(
    reports.every((r) => r.summary.pass),
    "pixel tolerance or motion failed"
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
