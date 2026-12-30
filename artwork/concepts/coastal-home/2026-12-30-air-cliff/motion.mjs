// Offline comparison of adjacent frames. Include every pixel covered at either endpoint.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
const root = process.argv[2];
assert(root);
const read = (name) => readFileSync(resolve(root, name));
const score = JSON.parse(read("score.json")),
  limit = 1 / 1024;
assert.equal(score.limit, limit);
assert.equal(score.frames.length, 4);
function pair(i, key) {
  return ["gl", "gpu"].map((engine) => {
    const name = engine + "-" + key,
      buffer = read(i + "-" + name);
    assert.equal(createHash("sha256").update(buffer).digest("hex"), score.frames[i].hashes[name]);
    return new Float16Array(buffer.buffer, buffer.byteOffset, buffer.length / 2);
  });
}
const results = [];
for (const key of ["air", "tone"]) {
  let [x, y] = pair(0, key);
  for (let i = 1; i <= 3; i++) {
    const [a, b] = pair(i, key);
    assert(x.length === a.length && y.length === b.length && x.length === y.length);
    const r = { key, from: i - 1, to: i, union: 0, peak: 0, over: 0, alpha: 0, staleGL: 0, staleGPU: 0, repeatMismatch: 0 };
    for (let k = 0; k < a.length; k += 4) {
      if (!a[k + 3] && !b[k + 3] && !x[k + 3] && !y[k + 3]) continue;
      r.union++;
      if (a[k + 3] !== b[k + 3] || x[k + 3] !== y[k + 3]) r.alpha++;
      let d = 0,
        gl = 0,
        gpu = 0;
      for (let j = k; j < k + 3; j++) {
        gl = Math.max(gl, Math.abs(a[j] - x[j]));
        gpu = Math.max(gpu, Math.abs(b[j] - y[j]));
        d = Math.max(d, Math.abs(a[j] - x[j] - (b[j] - y[j])));
      }
      assert(Number.isFinite(d));
      r.peak = Math.max(r.peak, d);
      r.over += Number(d > limit);
      r.staleGL += Number(gl > limit);
      r.staleGPU += Number(gpu > limit);
      if (i === 3 && (gl || gpu || a[k + 3] !== x[k + 3] || b[k + 3] !== y[k + 3])) r.repeatMismatch++;
    }
    results.push(r);
    x = a;
    y = b;
  }
}
console.log(JSON.stringify({ limit, results }, null, 2));
assert.deepEqual(score.failures, []);
for (const r of results) {
  assert(r.union > 0 && r.over === 0 && r.alpha === 0 && r.repeatMismatch === 0);
  if (r.to < 3) assert(Math.min(r.staleGL, r.staleGPU) > 100);
}
