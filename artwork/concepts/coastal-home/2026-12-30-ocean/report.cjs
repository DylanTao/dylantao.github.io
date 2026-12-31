// Localise an exact repeat failure without discarding or accepting a changed pixel.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const dir = process.argv[2];
const read = (k) => fs.readFileSync(path.join(dir, k));
const { frames, assets } = JSON.parse(read("inputs.json")),
  m = frames[1].mirror;
const field = (key, t) => {
  const b = read(key);
  return new t(b.buffer, b.byteOffset, b.byteLength / t.BYTES_PER_ELEMENT);
};
const first = field("1-mirror-color", Float16Array),
  last = field("6-mirror-color", Float16Array),
  depth = field("1-mirror-depth", Float32Array);
assert.deepEqual(frames[1].water.uniforms, frames[6].water.uniforms);
for (const k of ["view", "proj", "eye", "w", "h"]) assert.deepEqual(m[k], frames[6].mirror[k]);
const mismatches = [];
for (let j = 0; j < first.length; j++) {
  if (first[j] === last[j]) continue;
  const i = Math.floor(j / 4),
    x = i % m.w,
    y = Math.floor(i / m.w);
  const view = [((2 * (x + 0.5)) / m.w - 1) / m.proj[0], ((2 * (y + 0.5)) / m.h - 1) / m.proj[5], -1];
  const dy = (m.view[4] * view[0] + m.view[5] * view[1] - m.view[6]) / Math.hypot(...view);
  mismatches.push({
    x,
    y,
    depth: depth[i],
    dy,
    seaDistance: dy > 0 ? (m.seaLevel - m.eye[1]) / dy : null,
    channel: "RGBA"[j % 4],
    first: first[j],
    last: last[j],
  });
}
const differing = Object.keys(assets).filter((name) => name.startsWith("1-") && assets[name].hash !== assets["6-" + name.slice(2)].hash);
console.log(JSON.stringify({ width: m.w, height: m.h, differing, channelErrors: mismatches.length, first16: mismatches.slice(0, 16) }, null, 2));
if (differing.length) process.exitCode = 1;
