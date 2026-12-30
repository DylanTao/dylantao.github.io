// Run at site root, importing only the local native decoder and geometry code.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";

const load = (k) => import(pathToFileURL(path.resolve(k)).href);
const { nativeGeometry } = await load("test/helpers/coastal-native-geometry.mjs");
const { settleNorthCap, joinBeachSand, joinShoreStones, seatTidePools, fitPoolRims } = await load("assets/js/home-scene/north-cap.mjs");
const { POOL_BED, POOL_EXTENT } = await load("assets/js/home-scene/pool-bed.mjs");
const root = process.env.WORK;
const json = (k) => JSON.parse(fs.readFileSync(k, "utf8"));
const base = json("assets/models/home/manifest.json").terrain.tidePools;
const coast = await nativeGeometry("coast.glb");
settleNorthCap(coast);
joinShoreStones(coast);
joinBeachSand(coast);
assert.equal(seatTidePools(coast), 128);
assert.equal(fitPoolRims(coast, base), true);
let surface;
coast.traverse((m) => {
  if (m.material?.name === "tide pool sea glass") surface = m;
});
const g = surface.geometry;
const xyz = g.attributes.position;
assert.equal(xyz.count, 128);
assert.equal(g.index.count, 372);
assert.equal(POOL_EXTENT, 1.18);
const beds = Uint8Array.from(POOL_BED, (c) => c.charCodeAt(0) - 48);
assert.equal(beds.length, 64 * 64 * 2);
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const positions = Buffer.from(xyz.array.buffer, xyz.array.byteOffset, xyz.array.byteLength);
const indices = Buffer.from(Uint32Array.from(g.index.array).buffer);
const stats = {
  vertices: xyz.count,
  indices: g.index.count,
  extent: POOL_EXTENT,
  depthBytes: beds.byteLength,
  positionSHA256: hash(positions),
  indexSHA256: hash(indices),
  depthSHA256: hash(beds),
  basins: [],
};
for (const [
  l,
  {
    center: [x, y, z],
    radii: [a, b],
  },
] of base.entries()) {
  const members = new Set();
  let minScale = Infinity,
    maxScale = 0,
    area = 0,
    faces = 0,
    edgeCount = new Map();
  for (let i = 0; i < xyz.count; i++) {
    if (Math.abs(xyz.getY(i) - y) > 0.001) continue;
    members.add(i);
    const scale = Math.hypot((xyz.getX(i) - x) / a, (xyz.getZ(i) - z) / b);
    minScale = Math.min(minScale, scale);
    maxScale = Math.max(maxScale, scale);
  }
  assert.equal(members.size, 64);
  assert(minScale < 1 && maxScale > 1.1 && maxScale < POOL_EXTENT);
  for (let i = 0; i < g.index.count; i += 3) {
    const [a, b, c] = g.index.array.slice(i, i + 3);
    if (!members.has(a)) continue;
    assert(members.has(b) && members.has(c));
    for (const [u, v] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      const id = Math.min(u, v) * 128 + Math.max(u, v);
      edgeCount.set(id, (edgeCount.get(id) || 0) + 1);
    }
    const cross = (xyz.getZ(b) - xyz.getZ(a)) * (xyz.getX(c) - xyz.getX(a)) - (xyz.getX(b) - xyz.getX(a)) * (xyz.getZ(c) - xyz.getZ(a));
    assert(cross > 0);
    area += cross / 2;
    faces++;
  }
  assert.equal(faces, 62);
  assert.equal([...edgeCount.values()].filter((n) => n === 1).length, 64);
  assert.equal([...edgeCount.values()].filter((n) => n === 2).length, 61);
  stats.basins.push({ faces, area, minScale, maxScale });
}
console.log(stats.basins);
if (!process.argv.includes("--preflight")) {
  const snap = json(path.join(root, "raw-approach/captures/0.json"));
  const [draw] = snap.draws;
  const match = (a, b, k) => assert(Buffer.from(a, "base64").equals(b), "Capture differs from source: " + k);
  match(draw.position, positions, "position");
  match(draw.indices, indices, "index");
  assert.deepEqual(draw.uniforms.modelMatrix, surface.matrixWorld.elements);
  const tex = snap.maps.poolDepth;
  assert(tex.w === 64 && tex.h === 64 && tex.format === "rgba8unorm");
  const rgba = Buffer.from(tex.data, "base64");
  assert.equal(rgba.length, 64 * 64 * 4);
  for (let i = 0; i < 64 * 64; i++) {
    assert.equal(rgba[i * 4], beds[i * 2]);
    assert.equal(rgba[i * 4 + 1], beds[i * 2 + 1]);
  }
  fs.writeFileSync(path.join(root, "geometry.json"), JSON.stringify(stats, null, 2) + "\n");
  console.log("Captured geometry, depth channels and transforms agree byte for byte.");
}
