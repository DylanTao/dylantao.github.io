// Evaluate the two controls first. A shared rendering omission can leave the
// two APIs in complete agreement while both depart from the live scene.
const assert = require("node:assert/strict");
const { readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { createHash } = require("node:crypto");
const input = process.env.CAPTURES,
  out = process.env.OUT;
const modes = ["control", "wind", "split", "both"];
const orders = ["forward", "reverse"];
const cases = [
  ["posed", 0],
  ["posed", 2],
  ["posed", 7],
  ["other", 0],
  ["other", 16],
];
function read(file) {
  const bytes = readFileSync(file);
  assert.equal(bytes.byteLength, 384 * 384 * 4, file);
  const data = new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4);
  assert(data.every((v) => v >= 0 && v <= 1) && data.some((v) => v < 0.99998), file);
  return data;
}
function compare(a, b) {
  let mask = 0,
    changed = 0,
    peak = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i] < 0.99998 !== b[i] < 0.99998) mask++;
    const d = Math.abs(a[i] - b[i]);
    if (d > 1e-5) changed++;
    peak = Math.max(peak, d);
  }
  return [mask, changed, peak.toPrecision(6)];
}
const columns =
  "route,frame,mode,api,plant_draws,triangles,mask_vs_live,depth_vs_live,peak_vs_live,mask_vs_gl,depth_vs_gl,peak_vs_gl,original_mask_misses_fixed,new_mask_misses";
const csv = [columns];
const acceptance = [];
for (const [folder, i] of cases) {
  const captures = join(input, folder, "captures");
  const reference = read(join(captures, i + ".depth"));
  const packet = readFileSync(join(captures, i + ".json"));
  const expectedTriangles = JSON.parse(packet).triangles;
  const sourceHash = createHash("sha256").update(packet).digest("hex");
  const originals = {};
  for (const api of ["gl", "gpu"]) originals[api] = read(join(captures, "forward-" + api + "-" + i + ".bin"));
  for (const variant of modes) {
    const pair = {};
    for (const api of ["gl", "gpu"]) {
      const name = [api, variant].join("-");
      const plans = orders.map((order) => {
        const log = JSON.parse(readFileSync(join(out, order + "-" + name + ".json")));
        assert.equal(log.length, cases.length);
        const row = log.find((row) => row.folder === folder && row.i === i);
        assert.equal(row.sha256, sourceHash);
        assert.equal(row.source, expectedTriangles);
        assert.equal(row.source, row.submitted);
        assert.equal(row.plants, i === 0 ? 0 : 27);
        assert.equal(row.errors.length, 0);
        return row;
      });
      assert.deepEqual(plans[0], plans[1]);
      const load = (order) => read(join(out, [order, name, folder, i].join("-") + ".bin"));
      const depth = (pair[api] = load("forward"));
      assert.deepEqual(depth, load("reverse"), "order changed the result");
      const original = originals[api];
      if (variant === "control") assert.deepEqual(depth, original, "control differs from earlier replay");
      if (variant === "wind" && i === 0) assert.deepEqual(depth, original, "non-plant frame changed");
      const [mask, changed, peak] = compare(depth, reference);
      const [cross, delta, peakDelta] = compare(depth, pair.gl);
      let fixed = 0,
        introduced = 0;
      for (let k = 0; k < depth.length; k++) {
        const wasWrong = original[k] < 0.99998 !== reference[k] < 0.99998;
        const nowWrong = depth[k] < 0.99998 !== reference[k] < 0.99998;
        if (wasWrong && !nowWrong) fixed++;
        if (!wasWrong && nowWrong) introduced++;
      }
      csv.push(
        [folder, i, variant, api, plans[0].plants, plans[0].source, mask, changed, peak, cross, delta, peakDelta, fixed, introduced].join(",")
      );
      const hasWind = variant === "wind" || variant === "both";
      const expected = hasWind && i !== 0 ? compare(originals.gl, reference)[0] : 0;
      acceptance.push({ folder, i, api, variant, fixed, expected, introduced });
    }
  }
}
writeFileSync(join(out, "comparison.csv"), csv.join("\n") + "\n");
console.log(csv.join("\n"));
for (const test of acceptance) {
  assert.equal(test.introduced, 0, JSON.stringify(test));
  assert.equal(test.fixed, test.expected, JSON.stringify(test));
}
