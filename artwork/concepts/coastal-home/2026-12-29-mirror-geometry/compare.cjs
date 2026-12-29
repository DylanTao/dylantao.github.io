// Print the timings and compare every frame to the source and to the other API.
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const assert = require("node:assert/strict");
const root = process.env.OUT;
function compare(a, b) {
  assert.equal(a.length, 384 * 384);
  assert.equal(b.length, a.length);
  let coverage = 0,
    changed = 0,
    peak = 0;
  for (let j = 0; j < a.length; j++) {
    if (a[j] < 0.99998 !== b[j] < 0.99998) coverage++;
    const d = Math.abs(a[j] - b[j]);
    if (d > 1e-5) changed++;
    peak = Math.max(d, peak);
  }
  return [coverage, changed, peak.toPrecision(5)];
}
console.log(
  "route,frame,order,api,triangles,draws,buffer_bytes,setup_ms,wall_ms,p95_ms,gpu_ms,gpu_p95_ms,mask_vs_live,depth_vs_live,peak_vs_live,mask_vs_gl,depth_vs_gl,peak_vs_gl"
);
for (const folder of ["posed", "other"]) {
  const r = join(root, folder, "captures");
  const load = (fn) => readFileSync(join(r, fn));
  const depth = (fn) => {
    const b = load(fn);
    return new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4);
  };
  const reference = JSON.parse(load("frames.json"));
  assert(reference.data.every((d) => d.w === 384 && d.h === 384 && /NVIDIA/.test(d.backend)));
  for (const order of ["forward", "reverse"]) {
    for (const api of ["gl", "gpu", "bundle"]) {
      const name = order + "-" + api;
      const rows = JSON.parse(load(name + ".json"));
      assert.equal(rows.length, reference.data.length);
      for (const row of rows) {
        const i = row.i,
          file = name + "-" + i + ".bin";
        assert.equal(row.source, row.submitted);
        assert.equal(row.wallSamples.length, 20);
        assert.equal(row.gpuSamples.length, 20);
        assert.deepEqual(load(file), load("forward-" + (api === "bundle" ? "gpu" : api) + "-" + i + ".bin"));
        const a = depth(file);
        const source = compare(a, depth(i + ".depth"));
        const gl = compare(a, depth("forward-gl-" + i + ".bin"));
        const ms = [row.startup, ...row.wall, ...row.gpu].map((v) => v.toFixed(4));
        console.log([folder, i, order, api, row.source, row.draws, row.bufferBytes, ...ms, ...source, ...gl].join(","));
      }
    }
  }
}
