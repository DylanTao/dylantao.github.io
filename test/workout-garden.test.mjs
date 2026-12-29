import assert from "node:assert/strict";
import test from "node:test";
import { loadNativeModel, THREE } from "./helpers/coastal-native-avatar.mjs";
import { bindWorkoutLawn, dressWorkoutGarden } from "../assets/js/home-scene/deferred/workout-garden.mjs";

const { scene: shell } = await loadNativeModel("home-shell.glb");
const { scene: detail } = await loadNativeModel("detail-ocean-baths.glb");
const lawn = shell.getObjectByName("core_workout_garden_lawn__coastal_bentgrass_turf");
const beds = detail.getObjectByName("core_workout_garden_gravel_beds__garden_river_gravel");
const sedges = ["coastal_sedge_leaf", "salt_meadow_leaf"].map((name) => detail.getObjectByName("core_workout_garden_sedge__" + name));
const leaves = () => sedges.reduce((sum, m) => sum + m.geometry.index.count / 3, 0);

test("streaming the garden keeps the walk surfaces and the existing two foliage batches", async () => {
  const before = leaves();
  const surfaces = [lawn, beds].map((m) => m.geometry.attributes.position.array.slice());
  const meshes = [];
  detail.traverse((o) => {
    if (o.isMesh) meshes.push(o.uuid);
  });
  await dressWorkoutGarden(detail, shell);
  const after = [];
  detail.traverse((o) => {
    if (o.isMesh) after.push(o.uuid);
  });
  assert.deepEqual(after, meshes);
  for (const [i, m] of [lawn, beds].entries()) assert.deepEqual(m.geometry.attributes.position.array, surfaces[i]);
  assert.ok(leaves() > before + 3000 && leaves() < before + 6500);
  for (const mesh of sedges) {
    assert.equal(mesh.userData.walk, "through");
    const { position: p, normal: n, color: c } = mesh.geometry.attributes;
    assert.equal(c.itemSize, 4);
    assert.equal(c.count, p.count);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      assert.ok(y > 0.04 && y < 0.48);
      assert.ok(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 0.001);
      assert.ok(!(x > 5.15 && x < 5.82 && z < -1.55 && z > -3.45), "a blade pierced the cork mat");
    }
  }
  const geometries = sedges.map((o) => o.geometry);
  const tile = lawn.material.map;
  await dressWorkoutGarden(detail, shell);
  assert.equal(bindWorkoutLawn(shell).material.map, tile);
  assert.ok(sedges.every((o, i) => o.geometry === geometries[i]));
});

test("the wrapping lawn tile has no black seam and follows the original map through style changes", () => {
  const mesh = lawn.clone();
  const base = (mesh.material = mesh.material.clone());
  base.map = new THREE.Texture();
  const physical = base.clone(),
    custom = base.clone();
  custom.map = new THREE.Texture();
  mesh.userData.baseMaterial = base;
  mesh.userData.styleMaterials = { realistic: physical, custom };
  mesh.material = physical;
  const customMap = custom.map;
  bindWorkoutLawn(mesh);
  assert.equal(physical.map, base.map);
  assert.equal(custom.map, customMap);
  assert.equal(base.map.wrapS, THREE.RepeatWrapping);
  assert.equal(base.map.wrapT, THREE.RepeatWrapping);
  assert.equal(base.map.generateMipmaps, true);
  const bytes = base.map.image.data;
  assert.deepEqual(bytes, bindWorkoutLawn(shell).material.map.image.data);
  let low = 255,
    high = 0;
  for (let i = 0; i < bytes.length; i += 4) {
    low = Math.min(low, bytes[i + 1]);
    high = Math.max(high, bytes[i + 1]);
  }
  assert.ok(low > 40 && high - low > 55);
  let released = false;
  base.map.addEventListener("dispose", () => {
    released = true;
  });
  base.dispose();
  assert.ok(released);
});

test("a teardown during streaming leaves the live lawn untouched", async () => {
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ map: new THREE.Texture() }));
  mesh.name = lawn.name;
  const original = mesh.material.map;
  let disposed = false;
  const stream = dressWorkoutGarden(new THREE.Group(), mesh, () => disposed);
  disposed = true;
  await stream;
  assert.equal(mesh.material.map, original);
});
