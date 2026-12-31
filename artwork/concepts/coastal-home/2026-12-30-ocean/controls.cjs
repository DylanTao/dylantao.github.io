// Check the archived shader identities without a browser. Supplying the raw
// experiment folder additionally recomputes summaries from per-frame scores.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const arc = path.resolve("artwork/concepts/coastal-home/2026-12-30-waterline");
const sha = (b) => createHash("sha256").update(b).digest("hex");
const base = require(arc + "/sum.cjs").sum(require(arc + "/phase.cjs").phase(require(arc + "/ocean.cjs").oceanWGSL));
const folder = process.argv[2];
const records = folder ? null : require("./controls.json");
const summary = {};
function report(k, name, code, count, reference) {
  if (records) {
    assert.equal(records[k].shader, sha(code), k);
    assert.equal(records[k].tested, count);
    assert.equal(records[k].reference, reference);
    return;
  }
  const run = JSON.parse(fs.readFileSync(path.join(folder, name, "run.json")));
  assert.equal(run.reference || "native", reference);
  assert.equal(run.shader, sha(code));
  const saved = JSON.parse(fs.readFileSync(path.join(folder, name + ".json")));
  assert.equal(saved.stage, "normal");
  assert.equal(saved.shader, sha(code));
  assert.equal(saved.frames.length, 6);
  assert.deepEqual(saved.frames[0], saved.frames[5]);
  const rows = saved.frames.slice(0, 5);
  const over = rows.reduce((n, r) => n + r.over, 0);
  const peaks = rows.map((r) => r.peak);
  const tested = rows.reduce((n, r) => n + r.count, 0);
  assert.equal(tested, count);
  for (const [index, row] of rows.entries()) {
    for (const [key, field] of [
      ["color", "light"],
      ["depth", "depth"],
      ["ids", "id"],
    ])
      assert.equal(row[key], run.hashes[index + 1 + "-gpu-" + field]);
  }
  summary[k] = { reference, tested, over, peaks, shader: saved.shader, outputHash: sha(rows.map((r) => r.color).join("")) };
}
for (const k of ["original", ..."ABCDEFGHIJ"]) {
  process.env.WAVE_VARIANT = k;
  const code = require(k === "original" ? "./surface.cjs" : "./variants.cjs").shade(base, "normal");
  const name = (k === "original" ? "normal" : "var" + k) + "2";
  report(k, name, code, 373629, "native");
}
const src = require("./surface.cjs").shade(base, "normal");
for (const mode of ["fused", "inverse"]) report(mode, "uv" + mode + "2", require("./coords.cjs").coordinates(src, mode), 373629, "native");
process.env.SURF_INTEGER = "1";
const ramp = require("./ramp.cjs").shade(base, "normal");
report("ramp720", "ramp2", ramp, 373629, "cont");
report("ramp1080", "ramp3", ramp, 840597, "cont");
const scores = records || summary;
assert.deepEqual(scores.A, scores.original);
assert.deepEqual(scores.B, scores.original);
for (const result of [scores.ramp720, scores.ramp1080]) {
  assert.equal(result.over, 0);
  assert(Math.max(...result.peaks) <= 1 / 1024);
}
console.log(records ? "All 15 normal trial shader identities verified." : JSON.stringify(summary, null, 2));
