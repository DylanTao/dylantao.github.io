import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { readFileSync } from "node:fs";
import { seatTidePools } from "./seat.mjs";
const { nativeGeometry } = await import(pathToFileURL(resolve("test/helpers/coastal-native-geometry.mjs")));
const THREE = await import(pathToFileURL(resolve("assets/js/three.module.min.js")));
const root = await nativeGeometry("coast.glb");
let rock;
const meshes = [];
root.traverse((m) => {
  if (!m.isMesh) return;
  if (m.material.name === "golden coastal sandstone") rock = m;
  m.material.side = THREE.DoubleSide;
  meshes.push(m);
});
const {
  terrain: { tidePools: pools },
} = JSON.parse(readFileSync("assets/models/home/manifest.json"));
const p = rock.geometry.attributes.position,
  ids = rock.geometry.index.array;
const unchanged = p.array.slice(),
  originalIds = ids.slice();
const V = (i) => new THREE.Vector3().fromBufferAttribute(p, i);
const N = (i) =>
  V(ids[i + 1])
    .sub(V(ids[i]))
    .cross(V(ids[i + 2]).sub(V(ids[i])));
const old = Array.from({ length: ids.length / 3 }, (_, k) => N(k * 3));
const ray = new THREE.Raycaster();
function testPool({ center: [x, y, z], radii: [a, b] }, state) {
  const seen = {};
  let n = 0;
  for (let j = -10; j <= 10; j++)
    for (let i = -10; i <= 10; i++) {
      if (i * i + j * j > 99) continue;
      ray.set(new THREE.Vector3(x + (i * a) / 10, y + 1.8, z + (j * b) / 10), new THREE.Vector3(0, -1, 0));
      const hits = ray.intersectObjects(meshes, false);
      const winner = hits[0].object.material.name;
      seen[winner] = (seen[winner] || 0) + 1;
      assert(hits.some((h) => h.object.material.name === "tide pool sea glass"));
      assert(hits.some((h) => h.object.material.name === "dry beach sand" || h.object.material.name === "wet tideline sand"));
      n++;
    }
  console.log({ x, state, n, seen });
  return seen["tide pool sea glass"] || 0;
}
const before = pools.map((pool) => testPool(pool, "original"));
assert.equal(seatTidePools(root), 128);
assert.equal(seatTidePools(root), 0);
assert.deepEqual(ids, originalIds);
const moved = new Set();
for (let i = 0; i < p.count; i++) {
  if (unchanged[3 * i + 1] === p.getY(i)) continue;
  moved.add(i);
  assert.equal(p.getX(i), unchanged[3 * i]);
  assert.equal(p.getZ(i), unchanged[3 * i + 2]);
}
assert.equal(moved.size, 128);
let cap = 0,
  side = 0;
const zero = [],
  up = [];
for (let k = 0; k < ids.length; k += 3) {
  const changed = ids.subarray(k, k + 3).filter((i) => moved.has(i)).length;
  if (!changed) continue;
  const n = N(k);
  if (old[k / 3].lengthSq() === 0) {
    zero.push(k / 3);
    assert.equal(n.lengthSq(), 0);
  } else assert(n.dot(old[k / 3]) > 0);
  if (changed === 3) {
    cap++;
    if (n.y > 0) up.push(k / 3);
    assert(n.equals(old[k / 3]));
  } else side++;
}
assert.deepEqual(zero, [738]);
assert.deepEqual(up, [22057]);
assert.equal(cap, 124);
assert.equal(side, 256);
console.log({ cap, side, moved: moved.size });
for (const [i, pool] of pools.entries()) assert(testPool(pool, "seated") > before[i]);
