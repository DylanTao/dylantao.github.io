import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import * as THREE from "../assets/js/three.module.min.js";
import { nativeHouseGeometry } from "./helpers/coastal-native-geometry.mjs";
import { settleNorthCap } from "../assets/js/home-scene/north-cap.mjs";

const home = new URL("../assets/models/home/", import.meta.url);
const manifest = JSON.parse(readFileSync(new URL("manifest.json", home)));
test("the mainland north cap keeps the cliff profile and closes each folded patch once", async () => {
  const coast = await nativeHouseGeometry(manifest.coast, manifest, home);
  const rock = coast.children[0].children[0];
  const {
      index,
      attributes: { position },
    } = rock.geometry,
    before = index.array.slice(),
    xyz = position.array.slice();
  const boundary = new Set(before.subarray(1039 * 3, 1118 * 3));
  boundary.add(before[1198 * 3 + 2]);
  boundary.add(before[1198 * 3 + 4]);
  const contour = [...boundary].slice(0, 81).sort((a, b) => position.getY(a) - position.getY(b));
  const old = before[1198 * 3 + 4];
  index.array[1198 * 3 + 4] = before[1198 * 3];
  const unexpected = index.array.slice();
  assert.equal(settleNorthCap(coast), false);
  assert.deepEqual(index.array, unexpected);
  index.array[1198 * 3 + 4] = old;
  assert.equal(settleNorthCap(coast), true);
  assert.equal(settleNorthCap(coast), false);
  assert.deepEqual(position.array, xyz);
  const used = new Set(),
    edges = new Map();
  for (let i = 0; i < before.length; i += 3) {
    if (!((i >= 1039 * 3 && i < 1118 * 3) || (i >= 1198 * 3 && i < 1200 * 3))) {
      for (let j = i; j < i + 3; j++) assert.equal(index.array[j], before[j]);
      continue;
    }
    const [a, b, c] = index.array.subarray(i, i + 3);
    const [u, v, w] = [a, b, c].map((id) => new THREE.Vector3().fromBufferAttribute(position, id));
    assert.ok(v.sub(u).cross(w.sub(u)).x > 0);
    for (const [p, q] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      used.add(p);
      const key = [Math.min(p, q), Math.max(p, q)].join("/");
      edges.set(key, (edges.get(key) || 0) + 1);
    }
  }
  assert.deepEqual(used, boundary);
  assert.equal([...edges.values()].filter((n) => n === 1).length, 83);
  assert.equal([...edges.values()].filter((n) => n === 2).length, 80);
  rock.material.side = THREE.DoubleSide;
  const ray = new THREE.Raycaster();
  // A centimetre seaward of every original profile segment must remain
  // empty. A centimetre inland, the cap must provide exactly one surface.
  for (const [i, b] of contour.slice(1).entries()) {
    const p = new THREE.Vector3().fromBufferAttribute(position, contour[i]).lerp(new THREE.Vector3().fromBufferAttribute(position, b), 0.41);
    for (const [offset, count] of [
      [-0.01, 0],
      [0.01, 1],
    ]) {
      ray.set(new THREE.Vector3(78, p.y, p.z + offset), new THREE.Vector3(-1, 0, 0));
      assert.equal(ray.intersectObject(rock).filter((h) => Math.abs(h.distance - 2) < 1e-6).length, count);
    }
  }
});
