// Node 24. Run from the site root. Inputs and outputs are outside of the checkout.
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const { createHash } = require("node:crypto");
const [out, source, mode] = process.argv.slice(2);
assert(path.isAbsolute(out) && path.isAbsolute(source));
assert(!out.toLowerCase().startsWith(process.cwd().toLowerCase()));
assert(!mode || ["--inputs", "--check"].includes(mode));
const hash = (x) => createHash("sha256").update(x).digest("hex");
const read = (dir, k) => fs.readFileSync(path.join(dir, k));
const text = (dir, k) => read(dir, k).toString().replaceAll("\r\n", "\n");
const put = (name, b) => fs.writeFileSync(path.join(out, name), b, { flag: "wx" });
const json = (obj) => JSON.stringify(obj, null, 2) + "\n";
const root = "artwork/concepts/coastal-home/2026-12-30-surf-post";
const recipe = JSON.parse(read(__dirname, "recipe.json"));
const surf = JSON.parse(read(root, "1440.json"));
assert.equal(surf.frames[0].raw, recipe.rawHash);
const upstream = JSON.parse(read(source, "score.json"));
assert.equal(upstream.frames.length, 4);
assert.equal(upstream.limit, 1 / 1024);
assert.equal(upstream.render.source, surf.source, "Scene source differs from the surf recipe");
assert(
  upstream.frames.every((f) => f.lighting?.length === 2),
  "Supply the lit haze frames with CLIFF_LIGHT enabled"
);
assert.deepEqual(upstream.failures, []);
const count = 5,
  n = read(source, "0-gl-air").length / 8;
const width = Math.sqrt((n * 16) / 9),
  height = (width * 9) / 16;
assert([1280, 1920, 2560, 3840].includes(width));
const meta = { ...recipe, width, height };
let x = width,
  y = height;
meta.recipe.levels = meta.recipe.levels.map(([, , weights]) => [(x = Math.round(x / 2)), (y = Math.round(y / 2)), weights]);

// Apply only the reviewed wrapper changes, to a copy of the replay in the external
// output folder. Both GL and WGSL rendering functions are kept byte for byte.
function patchedSource() {
  const raw = text(root, "surf-post.cjs");
  if (hash(raw) === recipe.patched) return raw;
  assert.equal(hash(raw), recipe.original, "Inspect archived replay changes before rerunning");
  const original = raw.split("\n"),
    next = [];
  let index = 0;
  for (const entry of text(__dirname, "replay.patch").trimEnd().split("\n").slice(2)) {
    const line = entry || " ";
    const match = /^@@ -(\d+)/.exec(line);
    if (match) {
      const start = Number(match[1]) - 1;
      assert(start >= index);
      next.push(...original.slice(index, start));
      index = start;
      continue;
    }
    assert([" ", "-", "+"].includes(line[0]));
    if (line[0] !== "+") assert.equal(original[index++], line.slice(1));
    if (line[0] !== "-") next.push(line.slice(1));
  }
  next.push(...original.slice(index));
  const result = next.join("\n");
  assert.equal(hash(result), recipe.patched);
  return result;
}
const patched = patchedSource();
const shader =
  read(path.dirname(root), "2026-12-28-pacific-display/display.wgsl").toString() +
  read(path.dirname(root), "2026-12-28-pacific-bloom/bloom.wgsl").toString();
const lf = "2dbf20dbd713ae3c63b6076405a833d7d1649e4ce5a02ec87cdf2ea59558a444";
assert.equal(hash(shader.replaceAll("\r\n", "\n")), lf);
assert.equal(surf.shader, "8a2f3543bd694dc20f6847adfedceb1bc36fe6566eac5f456585a29ffa80ad37");
function input(i, key) {
  if (i === 4) {
    // Separate synthetic control. It contains no scene colors.
    const p = new Float16Array(n * 4),
      r = Math.round(width / 160);
    for (let j = 0; j < n; j++) {
      const dx = (j % width) + 0.5 - width / 2,
        dy = Math.floor(j / width) + 0.5 - height / 2;
      const hot = dx * dx + dy * dy <= r * r,
        k = 4 * j;
      p[k] = hot ? 8 : 0.03125;
      p[k + 1] = hot ? 6 : 0.03125;
      p[k + 2] = hot ? 2 : 0.03125;
      p[k + 3] = 1;
    }
    return { bytes: Buffer.from(p.buffer), p };
  }
  const b = read(source, i + "-" + key + "-air");
  assert.equal(b.length, n * 8);
  assert.equal(hash(b), upstream.frames[i].hashes[key + "-air"]);
  const p = new Float16Array(b.buffer, b.byteOffset, n * 4);
  let covered = 0,
    peak = 0;
  for (let k = 0; k < p.length; k += 4) {
    const id = p[k + 3];
    assert(Number.isInteger(id) && id >= 0 && id <= 8);
    if (!id) assert(p[k] === 0 && p[k + 1] === 0 && p[k + 2] === 0, "nonempty background");
    peak = Math.max(peak, 0.299 * p[k] + 0.587 * p[k + 1] + 0.114 * p[k + 2]);
    p[k + 3] = Number(id > 0);
    covered += p[k + 3];
  }
  assert(Number.isFinite(peak));
  return { bytes: b, p, peak, covered };
}
function delta(a, b, prevA, prevB) {
  let peak = 0,
    over = 0,
    changed = 0,
    alpha = 0;
  for (let k = 0; k < a.length; k += 4) {
    let e = 0;
    for (let c = k; c < k + 4; c++) {
      const d = Math.abs(a[c] - b[c] - (prevA[c] - prevB[c]));
      e = Math.max(e, d);
      if (c === k + 3 && d) alpha++;
    }
    peak = Math.max(peak, e);
    over += Number(e > 2);
    changed += Number(e > 0);
  }
  return { peak, over, changed, alpha };
}
function score(compare) {
  const report = {
    width,
    height,
    limit: 1,
    deltaLimit: 2,
    render: JSON.parse(read(out, "render.json")),
    frames: [],
    failures: [...upstream.failures],
  };
  const gate = (ok, name) => {
    if (!ok) report.failures.push(name);
  };
  assert.equal(report.render.patch, hash(patched));
  assert.equal(report.render.parent, hash(read(source, "score.json")));
  assert.equal(report.render.recipe, hash(JSON.stringify(meta)));
  assert([surf.shader, hash(shader), lf].includes(report.render.shader));
  let prev;
  for (let i = 0; i < count; i++) {
    const synthetic = i === 4;
    const row = { i, synthetic, gl: {}, gpu: {} },
      pair = {};
    const raw = {};
    for (const key of ["gl", "gpu"]) {
      const f = input(i, key),
        name = i + "-" + key;
      const bytes = (raw[key] = read(out, name));
      assert.equal(bytes.length, n * 4);
      const final = (pair[key] = Buffer.from(bytes));
      let alphaChanged = 0,
        nonzeroOutside = 0;
      // Three's additive combine writes blur weight into alpha. Check native
      // parity before carrying the input coverage plane through to the cutout.
      for (let k = 3; k < final.length; k += 4) {
        const alpha = f.p[k] * 255;
        if (final[k] !== alpha) alphaChanged++;
        if (!alpha && final[k]) nonzeroOutside++;
        final[k] = alpha;
      }
      if (mode === "--check") assert.equal(hash(final), hash(read(out, name + "-rgba")));
      else put(name + "-rgba", final);
      row[key] = { input: hash(f.bytes), raw: hash(bytes), rgba: hash(final), alphaChanged, nonzeroOutside, covered: f.covered, peakLuma: f.peak };
      if (!synthetic) {
        row[key].source = upstream.frames[i].hashes[key + "-air"];
        gate(f.covered === upstream.frames[i].covered && f.covered > 0, "coverage " + name);
      }
      if (i === 0 || synthetic) {
        const skip = read(out, name + "-skip");
        assert.equal(skip.length, n * 4);
        for (let k = 3; k < skip.length; k += 4) skip[k] = final[k];
        row[key].bypass = compare(final, skip);
        if (synthetic) gate(row[key].bypass.over > 100, "synthetic bloom " + key);
        else if (f.peak < recipe.recipe.threshold) gate(!row[key].bypass.changed, "unlit bloom " + key);
      }
    }
    row.raw = compare(raw.gl, raw.gpu);
    row.display = compare(pair.gl, pair.gpu);
    gate(row.raw.over === 0 && row.raw.alpha === 0 && row.display.over === 0 && row.display.alpha === 0, "display " + i);
    if (i === 1 || i === 2) {
      row.delta = delta(pair.gl, pair.gpu, prev.gl, prev.gpu);
      row.stale = compare(pair.gl, prev.gpu);
      gate(row.delta.over === 0 && !row.delta.alpha && row.stale.over > 100, "motion " + i);
    }
    if (i === 3) {
      gate(
        ["gl", "gpu"].every((k) => ["input", "raw", "rgba"].every((field) => row[k][field] === report.frames[2][k][field])),
        "repeat"
      );
    }
    if (synthetic) gate(row.gl.input === row.gpu.input, "synthetic control inputs");
    report.frames.push(row);
    prev = pair;
    console.log("display", i, row.display, row.delta ?? "", row.gl.bypass ?? "");
  }
  const normalized = JSON.parse(json(report));
  if (mode === "--check") assert.deepEqual(normalized, JSON.parse(read(out, "score.json")));
  else put("score.json", json(report));
  assert.deepEqual(report.failures, []);
}
async function main() {
  if (mode === "--inputs") {
    for (let i = 0; i < count; i++)
      for (const k of ["gl", "gpu"]) {
        const f = input(i, k);
        console.log(i, k, width, height, f.covered, f.peak, hash(f.bytes).slice(0, 12));
      }
    return;
  }
  if (mode !== "--check") {
    fs.mkdirSync(out);
    put("surf-post.cjs", patched);
  }
  assert.equal(hash(read(out, "surf-post.cjs")), recipe.patched);
  const { replay, compare } = require(path.join(out, "surf-post.cjs"));
  if (mode === "--check") return score(compare);
  const { chromium } = require(require.resolve("playwright", { paths: [process.cwd()] }));
  const render = {
    patch: hash(patched),
    recipe: hash(JSON.stringify(meta)),
    parent: hash(read(source, "score.json")),
    sources: {},
    shader: hash(shader),
  };
  const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    render.browser = browser.version();
    // The replay's own frame routes take priority. Serve only local module files.
    const intercepted = {
      newPage: async () => {
        const page = await browser.newPage();
        await page.route("**/*", (r) => {
          const name = new URL(r.request().url()).pathname;
          if (!/^\/assets\/js\/[a-zA-Z0-9_./-]+\.m?js$/.test(name)) return r.abort();
          const body = text(process.cwd(), name.slice(1));
          render.sources[name] = hash(body);
          return r.fulfill({ body, contentType: "text/javascript" });
        });
        return page;
      },
    };
    for (const key of ["gl", "gpu"])
      render[key] = await replay(intercepted, key, meta, { readRaw: (i, k) => input(i, k).bytes, count, skipFrames: [0, 4], write: put });
    put("render.json", json(render));
  } finally {
    await browser.close();
  }
  score(compare);
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
