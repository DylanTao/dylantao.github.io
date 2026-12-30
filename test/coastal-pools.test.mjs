import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "../assets/js/three.module.min.js";
import { nativeGeometry } from "./helpers/coastal-native-geometry.mjs";
import { createSurfMaterials } from "../assets/js/home-scene/coastal-surf-material.mjs";
import { finishPhysicalMaterial } from "../assets/js/home-scene/realism.mjs";
import { POOL_BED } from "../assets/js/home-scene/pool-bed.mjs";
import { seatTidePools } from "../assets/js/home-scene/north-cap.mjs";
import { bakeMasks, bedModule } from "../bin/bake_coastal_pools.mjs";

test("the pool depths are up to date with the exported coast", async () => {
  const data = await bakeMasks();
  const actual = readFileSync(new URL("../assets/js/home-scene/pool-bed.mjs", import.meta.url), "utf8").replaceAll("\r\n", "\n");
  assert.equal(actual, bedModule(data));
});

test("both tide pool masks follow the first upward-facing surface below the native glass", async () => {
  const coast = await nativeGeometry("coast.glb");
  const pools = JSON.parse(readFileSync(new URL("../assets/models/home/manifest.json", import.meta.url))).terrain.tidePools;
  assert.equal(seatTidePools(coast), 128);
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
        ray.ray.origin.set(x + ((2 * i + 1) / size - 1) * rx, 0, z + ((2 * j + 1) / size - 1) * rz);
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
        const expected = Math.min(31, Math.max(0, Math.round(1000 * (hit.distance - plane.distance))));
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
