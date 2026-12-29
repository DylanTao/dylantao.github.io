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

test("cut blocks and river stones share one grain without changing the bench or flattening a facet", async () => {
  const copy = (source, name) => {
    const mesh = source.getObjectByName("core_workout_garden_" + name + "__garden_flamed_basalt");
    const own = new THREE.Mesh(mesh.geometry.clone(), mesh.material.clone());
    own.name = mesh.name;
    return own;
  };
  const blocks = copy(shell, "rill");
  const stones = copy(detail, "river_stones");
  const shared = blocks.material;
  const physical = shared.clone();
  blocks.userData = { baseMaterial: shared, styleMaterials: { realistic: physical } };
  blocks.material = physical;
  const native = [blocks, stones].map(({ geometry }) => geometry.toNonIndexed());
  await dressWorkoutGarden(new THREE.Group().add(stones), new THREE.Group().add(blocks));
  assert.equal(shared.map, null);
  const map = physical.map;
  assert.ok(map?.isDataTexture);
  assert.equal(map, stones.material.map);
  assert.equal(map.generateMipmaps, true);
  for (const [i, mesh] of [blocks, stones].entries()) {
    const rendered = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
    const { position: p, uv } = rendered.attributes;
    for (const key of Object.keys(native[i].attributes)) assert.deepEqual(rendered.attributes[key].array, native[i].attributes[key].array);
    for (let k = 0; k < p.count; k += 3) {
      const [a, b, c] = [0, 1, 2].map((offset) => new THREE.Vector3().fromBufferAttribute(p, k + offset));
      const [u, v, w] = [0, 1, 2].map((offset) => new THREE.Vector2().fromBufferAttribute(uv, k + offset));
      const area = b.sub(a).cross(c.sub(a)).length();
      const projected = Math.abs(v.sub(u).cross(w.sub(u))) * 0.49 ** 2;
      assert.ok(projected > 0.55 * area && projected < 1.01 * area, "no grazing projection");
    }
    rendered.dispose();
    native[i].dispose();
  }
  let releases = 0;
  map.addEventListener("dispose", () => releases++);
  physical.dispose();
  assert.equal(releases, 1);
  stones.material.dispose();
  shared.dispose();
  blocks.geometry.dispose();
});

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
