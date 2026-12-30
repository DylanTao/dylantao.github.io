import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const local = (f) => import(pathToFileURL(resolve(f)));
const { THREE: T, loadNativeModel } = await local("test/helpers/coastal-native-avatar.mjs");
const module = (name) => local("assets/js/home-scene/" + name + ".mjs");
const { settleNorthCap, joinShoreStones, joinBeachSand, seatTidePools, fitPoolRims } = await module("north-cap");
const cfg = JSON.parse(readFileSync("assets/models/home/manifest.json")),
  perches = JSON.parse(readFileSync("assets/models/home/wildlife-perch-support.json"));
const { scene: coast } = await loadNativeModel(cfg.coast);
coast.updateMatrixWorld(true);
const patches = perches.patches.filter((p) => p.kind === "rock");
const meshes = [];
coast.traverse((m) => {
  if (m.isMesh && /^(golden coastal sandstone|La Jolla bluff sandstone)$/.test(m.material.name)) meshes.push(m);
});
settleNorthCap(coast);
assert.equal(joinShoreStones(coast), 1783);
joinBeachSand(coast);
seatTidePools(coast);
assert.ok(fitPoolRims(coast, cfg.terrain.tidePools));
const triangles = [];
for (const [q, m] of meshes.entries()) {
  const p = m.geometry.attributes.position,
    idx = m.geometry.index.array;
  const points = Array.from({ length: p.count }, (_, i) => new T.Vector3().fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld));
  for (let i = 0; i < idx.length; i += 3)
    triangles.push({
      q,
      id: i / 3,
      tri: new T.Triangle(points[idx[i]], points[idx[i + 1]], points[idx[i + 2]]),
    });
}
const { wearRoosts } = await local(process.argv[2]);
const original = meshes.slice(0, 2).map((m) => m.geometry.clone());
const report = (g, h) => {
  const count = h.attributes.position.count;
  const altered = new Set();
  for (let i = 0; i < h.index.count; i++) if (g.index.array[i] !== h.index.array[i]) altered.add(Math.floor(i / 3));
  const shape = (p) => p.array.subarray(0, count * 3);
  for (const [n, a] of Object.entries(h.attributes)) assert.deepEqual(shape(g.attributes[n]), a.array);
  const ns = g.attributes.normal;
  for (let i = count; i < ns.count; i++) assert.ok(Math.abs(new T.Vector3().fromBufferAttribute(ns, i).length() - 1) < 1e-5);
  assert.equal(altered.size, 10);
  assert.equal(g.index.count, h.index.count + 30);
  return altered;
};
assert.ok(wearRoosts(coast));
assert.equal(wearRoosts(coast), false);
const added = meshes.slice(0, 2).map((m, i) => report(m.geometry, original[i]));
const newFaces = [];
for (let q = 0; q < 2; q++) {
  const g = meshes[q].geometry,
    indices = g.index.array;
  for (let i of [...added[q], ...Array.from({ length: 10 }, (_, j) => j + original[q].index.count / 3)]) {
    const vs = Array.from(indices.subarray(i * 3, i * 3 + 3), (id) => new T.Vector3().fromBufferAttribute(g.attributes.position, id));
    const tri = new T.Triangle(...vs);
    const norm = tri.getNormal(new T.Vector3());
    assert.ok(norm.y < 0.63);
    newFaces.push(tri);
  }
}
const keep = triangles.filter((f) => !added[f.q]?.has(f.id)).map((f) => f.tri),
  oldFaces = triangles.filter((f) => added[f.q]?.has(f.id)).map((f) => f.tri);
// Each replaced pair must cover its original outer edges and close around the new sample.
function boundary(tris) {
  const edges = new Map();
  for (const { a, b, c } of tris)
    for (const [p, q] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      const ends = [p.toArray().join(","), q.toArray().join(",")],
        sorted = [...ends].sort(),
        key = sorted.join("|");
      edges.set(key, (edges.get(key) || 0) + (ends[0] === sorted[0] ? 1 : -1));
    }
  return [...edges].filter(([_, v]) => v !== 0).sort();
}
assert.deepEqual(boundary(oldFaces), boundary(newFaces));
assert.ok(oldFaces.every((f) => f.getNormal(new T.Vector3()).y < 0.63));
const W = 1280,
  H = 800,
  F = (0.5 * H) / Math.tan((55 * Math.PI) / 360);
function scan(eye, target) {
  const front = new T.Vector3().subVectors(target, eye).normalize(),
    right = new T.Vector3().crossVectors(front, new T.Vector3(0, 1, 0)).normalize(),
    up = new T.Vector3().crossVectors(right, front);
  const pt = (p) => {
    const r = p.clone().sub(eye),
      z = r.dot(front);
    return [W * 0.5 + (F * r.dot(right)) / z, H * 0.5 - (F * r.dot(up)) / z, 1 / z];
  };
  const depth = new Float32Array(W * H),
    owners = new Int8Array(W * H);
  function draw(f, id) {
    const { a, b, c } = f;
    if (Math.abs(a.x - target.x) > 5 || Math.abs(a.z - target.z) > 5) return;
    const [x, y, t] = pt(a),
      [x1, y1, u] = pt(b),
      [x2, y2, v] = pt(c);
    if (t <= 0 || u <= 0 || v <= 0) return;
    const det = (x1 - x) * (y2 - y) - (x2 - x) * (y1 - y);
    if (Math.abs(det) < 1e-5) return;
    for (let j = Math.max(0, Math.ceil(Math.min(y, y1, y2))); j <= Math.min(H - 1, Math.max(y, y1, y2)); j++)
      for (let i = Math.max(0, Math.ceil(Math.min(x, x1, x2))); i <= Math.min(W - 1, Math.max(x, x1, x2)); i++) {
        const a = ((i - x) * (y2 - y) - (x2 - x) * (j - y)) / det,
          b = ((x1 - x) * (j - y) - (i - x) * (y1 - y)) / det;
        if (a < 0 || b < 0 || a + b > 1) continue;
        const w = t + (u - t) * a + (v - t) * b,
          k = i + j * W;
        if (w > depth[k]) {
          depth[k] = w;
          owners[k] = id;
        }
      }
  }
  keep.forEach((f) => draw(f, 1));
  const common = depth.slice(),
    base = owners.slice();
  oldFaces.forEach((f) => draw(f, 2));
  const oldDepth = depth.slice(),
    oldOwner = owners.slice();
  depth.set(common);
  owners.set(base);
  newFaces.forEach((f) => draw(f, 2));
  let edges = 0,
    displaced = 0,
    visible = 0,
    outline = 0;
  for (let k = 0; k < owners.length; k++) {
    if (owners[k] !== 2 && oldOwner[k] !== 2) continue;
    visible++;
    if (owners[k] !== oldOwner[k]) {
      edges++;
      if (Math.abs(1 / depth[k] - 1 / oldDepth[k]) > 0.15) outline++;
    }
    if (Math.abs(1 / depth[k] - 1 / oldDepth[k]) > 0.005) displaced++;
  }
  return [visible, displaced, edges, outline];
}
console.log("inspection,visiblePatchPx,depthChangedOver5mmPx,occupancyPx,outlineAbove150mmPx");
for (const [id, origin, i] of [
  ["home-low", [-11.036, -5.534, -15.865], 0],
  ["close", [-10.4, -5.015, -14.752], 0],
  ["west", [-11.8, -5.359, -16.26], 0],
  ["choice", [-9.566, -5.324, -13.423], 0],
  ["turn", [-13.37, -4.85, -12.96], 1],
  ["east-inland", [15, -5.3, -11.3], 2],
  ["east-sea", [15, -5.3, -15.5], 3],
  ["east-side", [18, -5.3, -13.5], 3],
])
  console.log([id, ...scan(new T.Vector3(...origin), new T.Vector3(...patches[i].origin).add(new T.Vector3(0, -0.25, 0)))].join(","));
