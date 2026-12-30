import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "../assets/js/three.module.min.js";
import { nativeGeometry } from "./helpers/coastal-native-geometry.mjs";
import { createSurfMaterials } from "../assets/js/home-scene/coastal-surf-material.mjs";
import { walkKind } from "../assets/js/home-scene/colliders.mjs";
import { finishPhysicalMaterial } from "../assets/js/home-scene/realism.mjs";
import { POOL_BED, POOL_EXTENT } from "../assets/js/home-scene/pool-bed.mjs";
import { fitPoolRims, joinShoreStones, seatTidePools } from "../assets/js/home-scene/north-cap.mjs";
import { bakeMasks, bedModule } from "../bin/bake_coastal_pools.mjs";

test("the pool depths are up to date with the exported coast", async () => {
  const data = await bakeMasks();
  const actual = readFileSync(new URL("../assets/js/home-scene/pool-bed.mjs", import.meta.url), "utf8").replaceAll("\r\n", "\n");
  assert.equal(actual, bedModule(data));
});

test("both tide pool masks follow the first upward-facing surface below the native glass", async () => {
  const coast = await nativeGeometry("coast.glb");
  const pools = JSON.parse(readFileSync(new URL("../assets/models/home/manifest.json", import.meta.url))).terrain.tidePools;
  assert.equal(joinShoreStones(coast), 1783);
  assert.equal(seatTidePools(coast), 128);
  assert.equal(fitPoolRims(coast, pools), true);
  let water;
  coast.traverse((m) => {
    if (m.material?.name === "tide pool sea glass") water = m;
  });
  const size = 64;
  const data = Uint8Array.from(POOL_BED, (c) => c.charCodeAt(0) - 48);
  const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
  for (const [
    layer,
    {
      center: [x, , z],
      radii: [rx, rz],
    },
  ] of pools.entries()) {
    let rock = 0,
      sand = 0,
      under = 0;
    for (let j = 3; j < size; j += 9)
      for (let i = 3; i < size; i += 9) {
        ray.ray.origin.set(x + ((2 * i + 1) / size - 1) * rx * POOL_EXTENT, 0, z + ((2 * j + 1) / size - 1) * rz * POOL_EXTENT);
        const plane = ray.intersectObject(water, false)[0];
        if (!plane) continue;
        const contacts = ray.intersectObject(coast, true).filter((h) => h.object !== water && h.face.normal.y > 0);
        const hit = contacts.find((h) => h.distance >= plane.distance || h.object.material.name === "dry beach sand");
        if (hit) {
          if (hit.object.material.name === "dry beach sand") sand++;
          else rock++;
          if (hit !== contacts[0]) under++;
        }
        assert.ok(hit);
        const expected = Math.min(78, Math.max(0, Math.round(1000 * (hit.distance - plane.distance))));
        assert.equal(data[2 * (j * size + i) + layer], expected, "pool " + layer + " at texel " + [i, j]);
      }
    assert.ok(rock && sand && under, "sample both beds and a contact below an overhang");
  }
});

function compile(material) {
  const { vertexShader, fragmentShader } = THREE.ShaderLib.standard;
  const shader = { vertexShader, fragmentShader, uniforms: {} };
  material.onBeforeCompile(shader);
  return shader;
}
test("the shallow pool draw borrows the ocean clock, leaves the sand shader separate and releases one bed texture", async () => {
  const coast = await nativeGeometry("coast.glb");
  const pools = JSON.parse(readFileSync(new URL("../assets/models/home/manifest.json", import.meta.url))).terrain.tidePools;
  const shore = createSurfMaterials({ atlas: new Float32Array(16), lanes: 2, cells: 2, bounds: { minX: -1, maxX: 1, minS: -1, maxS: 1 } }, pools);
  const clock = { value: 5 };

  let glass;
  coast.traverse((mesh) => {
    if (mesh.material?.name === "tide pool sea glass") glass = mesh;
  });

  const material = finishPhysicalMaterial(glass.material, glass);
  const original = material.onBeforeCompile;
  shore.paintPool(material, clock);
  assert.notEqual(original, material.onBeforeCompile);
  const shader = compile(material);
  const map = shader.uniforms.poolDepth.value;
  assert.equal(map.image.data.byteLength, 8192);
  assert.equal(shader.uniforms.poolClock, clock);
  assert.equal(material.transparent, true);
  assert.equal(material.depthWrite, false);
  assert.equal(material.transmission ?? 0, 0);
  assert.equal(shader.fragmentShader.split("float depthBasin=").length, 2);
  assert.doesNotMatch(shader.fragmentShader, /beachRelief/);
  const hook = material.onBeforeCompile;
  shore.paintPool(material, clock);
  assert.equal(material.onBeforeCompile, hook);
  assert.equal(compile(material).uniforms.poolDepth.value, map);
  let disposed = 0;
  map.addEventListener("dispose", () => disposed++);
  shore.dispose();
  material.dispose();
  assert.equal(disposed, 1);
});

test("water reaches both stone walls, stays inside them and leaves Walk on the actual bottom", async () => {
  const coast = await nativeGeometry("coast.glb");
  const pools = JSON.parse(readFileSync(new URL("../assets/models/home/manifest.json", import.meta.url))).terrain.tidePools;
  joinShoreStones(coast);
  seatTidePools(coast);
  const stones = [];
  let water;
  coast.traverse((m) => {
    if (m.material?.name === "tide pool sea glass") water = m;
    if (["golden coastal sandstone", "La Jolla bluff sandstone"].includes(m.material?.name)) stones.push(m.geometry);
  });
  const p = water.geometry.attributes.position;
  const before = p.array.slice();
  const original = stones.map((g) => g.attributes.position.array.slice());
  const stale = structuredClone(pools);
  stale[1].radii[0] += 0.05;
  assert.equal(fitPoolRims(coast, stale), false);
  assert.deepEqual(p.array, before);
  stones.forEach((g, i) => assert.deepEqual(g.attributes.position.array, original[i]));
  assert.equal(fitPoolRims(coast, pools), true);
  assert.equal(fitPoolRims(coast, pools), false);
  assert.equal(walkKind(water, coast), null);
  assert.equal(water.geometry.index.count, 124 * 3);

  // Slice the actual two-material walls at water level. Each inner
  // segment belongs under the film, each outer segment beyond it.
  for (const {
    center: [x, y, z],
    radii: [a, b],
  } of pools) {
    const level = p.getY(Math.abs(p.getY(0) - y) < 0.001 ? 0 : 64);
    const sample = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
    let wet = 0,
      dry = 0;
    for (const {
      attributes: { position },
      index,
    } of stones) {
      for (let k = 0; k < index.count; k += 3) {
        const first = index.getX(k);
        if (Math.abs(position.getX(first) - x) > a * 1.55 || Math.abs(position.getZ(first) - z) > b * 1.55) continue;
        const corners = [0, 1, 2].map((i) => new THREE.Vector3().fromBufferAttribute(position, index.getX(k + i)));
        const inner = corners.some((v) => Math.abs(v.y - y + 0.076) < 0.0025);
        const outer = corners.some((v) => Math.abs(v.y - y + 0.12) < 0.0025);
        if (!inner && !outer) continue;
        const tops = corners.filter((v) => v.y > level);
        if (
          !tops.length ||
          tops.length === 3 ||
          !tops.every((v) => {
            const r = Math.hypot((v.x - x) / a, (v.z - z) / b);
            return r > 0.965 && r < 1.2 && v.y - y < 0.18;
          })
        )
          continue;
        const ends = [];
        for (const v of tops) for (const u of corners) if (u.y < level) ends.push(v.clone().lerp(u, (v.y - level) / (v.y - u.y)));
        assert.equal(ends.length, 2);
        for (let j = 0; j <= 4; j++) {
          sample.ray.origin.lerpVectors(ends[0], ends[1], j / 4).y += 0.1;
          assert.equal(sample.intersectObject(water, false).length > 0, inner);
        }
        if (inner) wet++;
        else dry++;
      }
    }
    assert.deepEqual([wet, dry], [128, 128]);
  }
});
