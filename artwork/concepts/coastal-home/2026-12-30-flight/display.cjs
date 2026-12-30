// Node 24. Run from the site root with absolute paths outside the checkout.
// Only the anchor-free native GL lit+depth and camera matrices enter the renderer.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const [source, out, mode] = process.argv.slice(2);
assert(path.isAbsolute(source) && path.isAbsolute(out));
assert(!out.toLowerCase().startsWith(process.cwd().toLowerCase()));
assert([undefined, "--inputs", "--check"].includes(mode));
const archive = path.resolve("artwork/concepts/coastal-home");
const read = (d, name) => fs.readFileSync(path.join(d, name));
const raw = (d, name) => read(d, name).toString().replaceAll("\r\n", "\n");
const digest = (value) => createHash("sha256").update(value).digest("hex");
const recipe = JSON.parse(read(archive, "2026-12-30-rock-display/recipe.json"));
const save = (file, bytes) => fs.writeFileSync(path.join(out, file), bytes, { flag: "wx" });
const json = (value) => JSON.stringify(value, null, 2) + "\n";
const functions = {};
function body(file, first, end, identity) {
  const text = raw(archive, file);
  const a = text.indexOf(first),
    b = text.indexOf(end, a);
  assert(a >= 0 && b > a);
  const script = text.slice(a, b);
  const hash = digest(script);
  assert.equal(hash, identity);
  functions[file] = hash;
  return script;
}
const code =
  body(
    "2026-12-30-air-cliff/air-cliff.mjs",
    "async function bootGL(",
    "async function bootGPU(",
    "ff783f46f5bb8a0dd7548361bbddabea928011c7af260c383af235f255d04273"
  ) +
  body(
    "2026-12-30-surf-post/surf-post.cjs",
    "const glReplay =",
    "const gpuReplay =",
    "04f595a16d4cd4e86064fe1b18d3b39938a5a121f78eda4147b4dea5e5de2046"
  ) +
  "\nwindow.reference={bootGL,glReplay};";
new Function(code); // syntax only
const runs = [2, 3].map((n) => {
  const dir = path.join(source, "native" + n);
  const { frames } = JSON.parse(read(dir, "inputs.json"));
  const baseline = JSON.parse(read(source, "fixed" + n + ".json"));
  const { w, h } = frames[0];
  assert(baseline.passed && baseline.w === w && baseline.h === h && frames.length === 7 && baseline.frames.length === 6);
  for (const [i, f] of frames.entries()) {
    assert(f.w === w && f.h === h && f.near === 0.05 && f.far === 300 && f.seconds === 3 && f.view.length === 16 && f.proj.length === 16);
    if (i) assert.deepEqual(f.pose, baseline.frames[i - 1].pose);
  }
  return { n, w, h, frames, baseline, dir };
});
function data({ dir, w, h, baseline }, i) {
  const b = read(dir, i + "-gl-lit"),
    depth = read(dir, i + "-gl-depth"),
    r = baseline.frames[i - 1];
  assert.equal(digest(b), r.hashes["gl-lit"]);
  assert.equal(digest(depth), r.hashes["gl-depth"]);
  assert(b.length === w * h * 16 && depth.length === w * h * 4);
  const gl = new Float32Array(b.buffer, b.byteOffset, b.length / 4);
  const half = new Float16Array(gl);
  let count = 0;
  for (let j = 3; j < half.length; j += 4) {
    assert(Number.isInteger(half[j]) && half[j] >= 0 && half[j] <= 11);
    if (half[j]) count++;
  }
  assert.equal(count, r.covered);
  return { color: Buffer.from(half.buffer), depth };
}
async function render(browser, run) {
  const { n, w, h, frames } = run;
  const page = await browser.newPage();
  const parts = [],
    errors = [],
    sources = {};
  let files;
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text());
  });
  const origin = "http://127.0.0.1";
  await page.route("**/*", (r) => {
    const req = r.request(),
      url = new URL(req.url()),
      name = url.pathname;
    if (url.origin !== origin) return r.abort();
    if (name === "/") return r.fulfill({ contentType: "text/html", body: '<!doctype html><link rel="icon" href="data:,">' });
    if (/^\/assets\/js\/[a-zA-Z0-9_./-]+\.m?js$/.test(name)) {
      const body = raw(process.cwd(), name.slice(1));
      sources[name] = digest(body);
      return r.fulfill({ body, contentType: "text/javascript" });
    }
    if (name === "/store" && req.method() === "POST") {
      parts.push(req.postDataBuffer());
      return r.fulfill({ status: 204 });
    }
    if (name === "/color" || name === "/depth") return r.fulfill({ body: files[name.slice(1)], contentType: "application/octet-stream" });
    errors.push(name);
    return r.abort();
  });
  await page.goto(origin + "/");
  await page.addScriptTag({ content: code });
  const meta = { ...recipe, width: w, height: h };
  const info = await page.evaluate(async (meta) => {
    const { width: w, height: h } = meta;
    window.loadAir = async (name) => {
      const r = await fetch("/" + name);
      if (!r.ok) throw Error(name);
      const a = await r.arrayBuffer();
      if (name === "color") window.sourcePlane = a;
      return a;
    };
    const state = await window.reference.bootGL({ w, h });
    const finish = await window.reference.glReplay(meta, new Uint16Array(w * h * 4));
    if (finish.rendererName !== state.hardware) throw Error("Different GL devices");
    window.storeAir = async (bytes) => {
      const image = new Uint16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2);
      const original = new Uint16Array(window.sourcePlane);
      let count = 0;
      for (let k = 3; k < image.length; k += 4) {
        if (image[k] !== original[k]) throw Error("Haze changed ownership");
        if (image[k]) count++;
        else if (image[k - 1] || image[k - 2] || image[k - 3]) throw Error("Nonempty sky");
        image[k] = image[k] ? 0x3c00 : 0; // Half-float 1 or 0 for coverage.
      }
      window.count = count;
      finish.update(image);
      const result = finish.read();
      for (let k = 0; k < result.length; k += 4194304) {
        const r = await fetch("/store", { method: "POST", body: result.subarray(k, k + 4194304) });
        if (!r.ok) throw Error("Missing output");
      }
    };
    window.closeReference = () => finish.close();
    return state;
  }, meta);
  assert.equal(info.hardware, meta.renderer);
  assert(!info.rain && !info.overcast && !info.marine);
  const captures = [];
  for (let i = 1; i <= 6; i++) {
    files = data(run, i);
    parts.length = 0;
    const { view, proj } = frames[i];
    const count = await page.evaluate(
      async (f) => {
        await window.airDraw(f);
        return window.count;
      },
      { view, proj }
    );
    assert.equal(count, run.baseline.frames[i - 1].covered);
    assert.deepEqual(errors, []);
    const bytes = Buffer.concat(parts);
    assert.equal(bytes.length, w * h * 4);
    const hash = digest(bytes);
    save(n + "-" + i + "-gl", bytes);
    captures.push({ i, color: digest(files.color), depth: digest(files.depth), hash });
    console.log("native", w, i, hash.slice(0, 16));
  }
  await page.evaluate(() => window.closeReference());
  await page.close();
  assert.deepEqual(errors, []);
  return { n, w, h, info, sources, captures };
}
function compare(a, b, c = null, d = null) {
  let peak = 0,
    changed = 0,
    over = 0,
    alpha = 0;
  const limit = c ? 2 : 1;
  for (let k = 0; k < a.length; k += 4) {
    let e = 0;
    for (let j = k; j < k + 4; j++) {
      const err = Math.abs(a[j] - b[j] - (c ? c[j] - d[j] : 0));
      e = Math.max(e, err);
      if (j === k + 3 && err) alpha++;
    }
    if (e) changed++;
    if (e > limit) over++;
    peak = Math.max(peak, e);
  }
  return { peak, changed, over, alpha };
}
function score(run, record) {
  const { n, w, h, baseline } = run;
  const failures = [],
    rows = [];
  let prev;
  for (let i = 1; i <= 6; i++) {
    const files = data(run, i),
      src = baseline.frames[i - 1];
    const native = read(out, n + "-" + i + "-gl"),
      gpu = read(path.join(source, "fixed" + n), i + "-gpu-rgba");
    assert.equal(digest(gpu), src.hashes["gpu-rgba"]);
    assert.equal(gpu.length, w * h * 4);
    assert.equal(native.length, w * h * 4);
    const raw = digest(native);
    assert.deepEqual(record.captures[i - 1], { i, color: digest(files.color), depth: digest(files.depth), hash: raw });
    const half = new Uint16Array(files.color.buffer, files.color.byteOffset, files.color.length / 2);
    // The same coverage restore as stone-set. Keep raw bytes separately.
    let alphaChanged = 0;
    for (let k = 3; k < native.length; k += 4) {
      const id = half[k] ? 255 : 0;
      if (native[k] !== id) alphaChanged++;
      native[k] = id;
    }
    const display = compare(native, gpu);
    if (display.over || display.alpha) failures.push("display " + i);
    const row = { i, raw, alphaChanged, gl: digest(native), gpu: digest(gpu), display };
    if (prev) {
      row.motion = compare(native, gpu, prev.native, prev.gpu);
      row.stale = compare(native, prev.gpu);
      if (row.motion.over || row.motion.alpha || row.stale.over <= 100) failures.push("motion " + i);
    }
    prev = { native, gpu };
    rows.push(row);
    console.log(w, i, display.changed, "changed, peak", display.peak, "motion", row.motion?.peak);
  }
  for (const key of ["raw", "gl", "gpu"]) if (rows[0][key] !== rows[5][key]) failures.push("repeat " + key);
  return { n, w, h, rows, failures };
}
async function main() {
  if (mode === "--inputs") {
    for (const run of runs)
      for (let i = 1; i <= 6; i++) {
        const inputs = data(run, i);
        console.log(run.w, i, digest(inputs.color).slice(0, 16), digest(inputs.depth).slice(0, 16));
      }
    return;
  }
  if (mode !== "--check") {
    fs.mkdirSync(out);
    const { chromium } = require(require.resolve("playwright", { paths: [process.cwd()] }));
    const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
    try {
      const record = { browser: browser.version(), functions, recipe: digest(JSON.stringify(recipe)), runs: [] };
      for (const run of runs) record.runs.push(await render(browser, run));
      save("render.json", json(record));
    } finally {
      await browser.close();
    }
  }
  const record = JSON.parse(read(out, "render.json"));
  assert.deepEqual(record.functions, functions);
  assert.equal(record.recipe, digest(JSON.stringify(recipe)));
  for (const f of record.runs) for (const [k, hash] of Object.entries(f.sources)) assert.equal(digest(raw(process.cwd(), k.slice(1))), hash, k);
  const result = {
    displayLimit: 1,
    motionLimit: 2,
    readbacks: digest(read(out, "render.json")),
    runs: runs.map((r, k) => score(r, record.runs[k])),
  };
  if (mode === "--check") assert.deepEqual(result, JSON.parse(read(out, "display.json")));
  else save("display.json", json(result));
  for (const r of result.runs) assert.deepEqual(r.failures, []);
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
