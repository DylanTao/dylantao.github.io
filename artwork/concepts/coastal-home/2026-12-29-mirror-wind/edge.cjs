// Follow the single WebGPU-only mask error through the near clip in other/0.
// These calculations use the saved double precision matrices and a simulated
// 1/256-pixel raster grid. The driver may round its vertices differently.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const folder = path.join(process.env.CAPTURES, "other", "captures");
const frame = JSON.parse(fs.readFileSync(path.join(folder, "0.json")));
const decode = (bytes, T = Float32Array) => new T(bytes.buffer, bytes.byteOffset, bytes.byteLength / T.BYTES_PER_ELEMENT);
const live = decode(fs.readFileSync(path.join(folder, "0.depth")));
const trial = decode(fs.readFileSync(path.join(process.env.OUT, "forward-gpu-both-other-0.bin")));
const disagreements = [];
for (let i = 0; i < live.length; i++) if (live[i] < 0.99998 !== trial[i] < 0.99998) disagreements.push(i);
assert.deepEqual(disagreements, [168 * 384 + 307]);
const [k] = disagreements;
const x = (k % 384) + 0.5,
  y = Math.floor(k / 384) + 0.5;
const draw = frame.draws[938];
assert(draw.geometry === 894 && draw.instances === 1 && draw.start === 0 && !draw.matrices && draw.write && draw.side === 2);
const geometry = frame.arrays[draw.geometry];
const positions = decode(Buffer.from(geometry.positions, "base64"));
const indices = decode(Buffer.from(geometry.index, "base64"), Uint32Array);
const triangle = Array.from(indices.slice(1657 * 3, 1657 * 3 + 3));
assert.deepEqual(triangle, [1922, 1924, 1923]);
function apply(m, p) {
  return [0, 1, 2, 3].map((j) => p[0] * m[j] + p[1] * m[j + 4] + p[2] * m[j + 8] + p[3] * m[j + 12]);
}
const [a, b, c] = triangle.map((i) => apply(frame.projection, apply(draw.transform, [...positions.slice(3 * i, 3 * i + 3), 1])));
const near = (p) => p[2] + p[3];
assert(near(a) > 0 && near(b) > 0 && near(c) < 0);
const edge = [a, b].map((p) => {
  const point = p.map((v, i) => (c[i] * near(p) - v * near(c)) / (near(p) - near(c)));
  return point.slice(0, 2).map((v) => 192 + (192 * v) / point[3]);
});
function offset([[ax, ay], [bx, by]]) {
  assert(ax > x && x > bx);
  return ay + ((by - ay) * (x - ax)) / (bx - ax) - y;
}
const snap = edge.map((point) => point.map((v) => Math.round(v * 256) / 256));
assert(Math.abs(offset(edge)) < 1 / 512);
assert.equal(offset(snap), 0);
console.log({ x, y, live: live[k], gpu: trial[k], triangle, edge, snap, offset: offset(edge), snappedOffset: offset(snap) });
