// Process four current coast poses on one GPU device without sending interim
// buffers back to the CPU. Raw comparisons are isolated after the measured run.
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  http = require("node:http"),
  path = require("node:path");
const { createHash, randomUUID } = require("node:crypto");
const { chromium } = require(require.resolve("playwright", { paths: [process.cwd()] }));
const rock = require("./rock.cjs"),
  sun = require("./sun.cjs"),
  air = require("./loop-air.cjs"),
  measure = require("./browser.cjs");
const sha = (b) => createHash("sha256").update(b).digest("hex");
const read = (...parts) => fs.readFileSync(path.join(...parts));
const [runner, stone, shadows, sky, probes, n, out] = process.argv.slice(2, 9);
assert(["2", "3"].includes(n));
assert(path.isAbsolute(out) && !out.toLowerCase().startsWith(process.cwd().toLowerCase()));
fs.mkdirSync(out);
function write(name, content) {
  fs.writeFileSync(path.join(out, name + ".json"), JSON.stringify(content, null, 2) + "\n", { flag: "wx" });
}
const traces = process.argv.includes("--diagnostics");
const loops = Number(process.env.COAST_LOOPS ?? 0);
assert(Number.isInteger(loops) && loops >= 0 && loops <= 80);
const dims = Number(n) === 2 ? [1280, 720] : [1920, 1080];
async function main() {
  const prepStart = performance.now();
  const dir = path.join(stone, "join" + n);
  const material = rock.prepareRock(runner, dir, sky, probes, shadows, traces);
  const overlap = process.argv.includes("--overlap");
  const compact = !process.argv.includes("--wide");
  const source = sun.prepareSun(shadows, [0, 1, 2, 3], undefined, compact);
  if (compact) {
    const refs = new Set();
    for (const mesh of material.config.meshes) {
      const key = mesh.attrs[3],
        before = material.blobs[key];
      const { indexFormat, data, maxIndex } = sun.packIndices(before);
      const id = "main-" + sha(data);
      material.blobs[id] = data;
      mesh.attrs[3] = id;
      mesh.indexFormat = indexFormat;
      mesh.maxIndex = maxIndex;
      if (id !== key) refs.add(key);
    }
    for (const k of refs) if (!JSON.stringify(material.config).includes(k)) delete material.blobs[k];
    material.stats.originalMaxima = material.config.meshes.map((m) => m.maxIndex);
    material.stats.indexTypes = material.config.meshes.map((m) => m.indexFormat);
  }
  const post = await air.prepare(material.frames);
  const packed = !process.argv.includes("--separate"),
    show = process.argv.includes("--show");
  const blobs = { ...source.blobs, ...material.blobs };
  const pieces = [],
    ranges = {};
  let offset = 0;
  for (const [k, b] of Object.entries(blobs)) {
    assert(b.byteLength % 4 === 0);
    ranges[k] = [offset, b.byteLength];
    offset += b.byteLength;
    pieces.push(b);
  }
  const config = Buffer.from(JSON.stringify({ main: material.config, sunConfig: source.config, post, ranges: packed ? ranges : null }));
  const browserScript = Buffer.from(
    [
      sun.createSun.toString(),
      rock.createRock.toString(),
      "const createPost = " + air.create.toString() + ";",
      measure.toString(),
      "window.renderCoast=measure;",
    ].join("\n")
  );
  const inputs = new Map([
    ["config", config],
    ["scene.js", browserScript],
  ]);
  if (packed) inputs.set("mesh", Buffer.concat(pieces, offset));
  else for (const [k, b] of Object.entries(blobs)) inputs.set("file/" + k, b);
  const stats = {
    dims,
    loops,
    traces,
    packed,
    compact,
    show,
    overlap,
    bodyBytes: offset,
    requests: inputs.size - 2,
    browser: material.browser,
    sun: source.stats,
    rock: material.stats,
    post: post.hashes,
    bytes: Array.from(inputs.values()).reduce((a, b) => a + b.length, 0),
    prepMs: performance.now() - prepStart,
  };
  const order = [0, 1, 2, 3, 0, 2],
    { w, h } = material.config;
  assert.deepEqual([w, h], dims);
  const checks = [],
    failures = [];
  const expected = {
    sun: (i) => [shadows, i + "-depth.bin"],
    lit: (i) => [dir, i + "-gpu-lit"],
    depth: (i) => [stone, "geom" + n, i + "-gpu-depth"],
    air: (i) => [stone, "air" + n, i + "-gpu-air"],
    out: (i) => [stone, "run" + n + "b", i + "-gpu-rgba"],
  };
  const { width, height } = source.stats;
  const sizes = { sun: 4 * width * height, lit: w * h * 16, air: w * h * 8, depth: w * h * 4, out: w * h * 4 };
  function compare(k, key, b) {
    const i = order[k],
      oracle = read(...expected[key](i));
    assert.equal(oracle.length, b.length, "Differing file length for " + key);
    const result = { k, i, key, bytes: b.length, original: sha(oracle), actual: sha(b) };
    if (result.original !== result.actual) {
      const Type = key === "air" ? Float16Array : key === "depth" || key === "lit" ? Float32Array : Uint8Array;
      const x = new Type(b.buffer, b.byteOffset, b.length / Type.BYTES_PER_ELEMENT),
        y = new Type(oracle.buffer, oracle.byteOffset, oracle.length / Type.BYTES_PER_ELEMENT);
      result.different = 0;
      result.peak = 0;
      result.alpha = 0;
      for (let j = 0; j < x.length; j++)
        if (x[j] !== y[j]) {
          if (!result.different) result.first = [j, x[j], y[j]];
          result.different++;
          result.peak = Math.max(result.peak, Math.abs(x[j] - y[j]));
          if (key !== "depth" && j % 4 === 3) result.alpha++;
        }
      console.log("different", k, key, result.different, result.peak, result.first);
      failures.push([k, key]);
      fs.writeFileSync(path.join(out, k + "-" + key), b, { flag: "wx" });
    }
    checks.push(result);
  }
  const prefix = "/" + randomUUID() + "/";
  let port;
  const server = http.createServer(async (req, res) => {
    try {
      assert.equal(req.headers.host, "127.0.0.1:" + port);
      assert(req.url.startsWith(prefix));
      const name = req.url.slice(prefix.length);
      res.setHeader("Cache-Control", "no-store");
      if (req.method === "GET" && !name) {
        res.setHeader("Content-Type", "text/html");
        res.end('<!doctype html><link rel="icon" href="data:,"><script src="scene.js"></script>');
        return;
      }
      if (req.method === "GET" && inputs.has(name)) {
        res.setHeader("Content-Type", name === "scene.js" ? "text/javascript" : "application/octet-stream");
        res.end(inputs.get(name));
        return;
      }
      const match = /^check\/([0-5])\/(sun|lit|depth|air|out)$/.exec(name);
      assert(match && req.method === "POST" && req.headers.origin === "http://127.0.0.1:" + port);
      const size = sizes[match[2]];
      assert.equal(+req.headers["content-length"], size);
      const buffer = Buffer.allocUnsafe(size);
      let pos = 0;
      for await (const chunk of req) {
        assert(pos + chunk.length <= size);
        chunk.copy(buffer, pos);
        pos += chunk.length;
      }
      assert.equal(pos, size);
      compare(+match[1], match[2], buffer);
      res.end("ok");
    } catch (e) {
      console.error(e.message);
      res.writeHead(400);
      res.end("unexpected request");
    }
  });
  await new Promise((yes, no) => server.once("error", no).listen(0, "127.0.0.1", yes));
  port = server.address().port;
  let browser;
  const errors = [];
  try {
    browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
    assert.equal(browser.version(), material.browser);
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    if (show) await page.exposeFunction("capturePose", async (i) => page.screenshot({ path: path.join(out, "frame" + i + ".png") }).then(() => null));
    page.on("pageerror", (e) => {
      console.error(e);
      errors.push(e.message);
    });
    page.on("console", (m) => {
      if (m.type() === "error") {
        console.error(m.text());
        errors.push(m.text());
      }
    });
    await page.goto("http://127.0.0.1:" + port + prefix);
    const metrics = await page.evaluate((opts) => window.renderCoast(opts), { loops, timestamp: true, validate: true, show, overlap });
    console.log("frame", w, h, "bytes", metrics.resources, "timing", metrics.timed, "checks", checks.length);
    write("run", { stats, metrics, checks, failures, errors });
    assert.deepEqual(errors, []);
    assert.deepEqual(failures, []);
    assert.equal(checks.length, 30);
    for (const [k, i] of order.entries())
      for (const key in expected) assert.equal(checks.filter((c) => c.k === k && c.i === i && c.key === key).length, 1);
  } finally {
    server.close();
    server.closeAllConnections();
    await browser?.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
