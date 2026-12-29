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

test("a continuous bronze edge holds the terrace water below the spout without changing the walk mesh", async () => {
  const source = detail.getObjectByName("core_workout_garden_spout__dark_bronze");
  const pool = shell.getObjectByName("core_workout_garden_rill__garden_collecting_water");
  const plinth = shell.getObjectByName("core_workout_garden_rill__garden_flamed_basalt");
  const spout = source.clone();
  spout.geometry = source.geometry.clone();
  const original = spout.geometry;
  const floor = plinth.geometry,
    water = pool.geometry;
  let releases = 0;
  original.addEventListener("dispose", () => releases++);
  const garden = new THREE.Group().add(spout);
  const model = new THREE.Group().add(pool.clone());
  await dressWorkoutGarden(garden, model);
  const g = spout.geometry;
  await dressWorkoutGarden(garden, model);
  assert.equal(spout.geometry, g);
  assert.equal(releases, 1);
  assert.equal(garden.children.length, 1);
  assert.equal(spout.material, source.material);
  assert.equal(plinth.geometry, floor);
  assert.equal(pool.geometry, water);
  const first = original.index.count;
  assert.deepEqual(g.index.array.slice(0, first), original.index.array);
  assert.ok(g.index.count - first <= 60 * 3);
  for (const [key, attr] of Object.entries(original.attributes)) {
    const result = g.attributes[key];
    assert.deepEqual(result.array.slice(0, attr.array.length), attr.array);
    assert.equal(result.count, g.attributes.position.count);
    assert.equal(result.normalized, attr.normalized);
  }

  const { min, max } = new THREE.Box3().setFromObject(pool);
  // Shoot rays along the surface through the ends and across the trough.
  // All four faces should stop them before they reach the edge of the water.
  const probe = new THREE.Raycaster();
  const axes = ["x", "z"];
  for (const axis of axes) {
    const cross = axis === "x" ? "z" : "x";
    for (const sign of [-1, 1]) {
      for (let j = 0; j <= 20; j++) {
        const point = min.clone().lerp(max, 0.5);
        point[cross] = THREE.MathUtils.lerp(min[cross] + 0.004, max[cross] - 0.004, j / 20);
        const dir = new THREE.Vector3();
        dir[axis] = sign;
        for (const height of [min.y, max.y, max.y + 0.004]) {
          point.y = height;
          probe.set(point, dir);
          const hit = probe.intersectObject(spout, false)[0];
          assert.ok(hit && hit.faceIndex >= first / 3);
          const boundary = sign === 1 ? max[axis] : min[axis];
          assert.ok(Math.abs(hit.point[axis] - (boundary - sign * 0.002)) < 0.0001);
        }
        point.y = max.y + 0.012;
        probe.set(point, dir);
        assert.equal(probe.intersectObject(spout, false).length, 0);
      }
    }
  }
  g.dispose();
});

test("the six stones stay in the gravel, clear of the basin, each other and the apron", async () => {
  const clone = (mesh) => {
    const m = new THREE.Mesh(mesh.geometry.clone(), mesh.material.clone());
    m.name = mesh.name;
    m.userData = { ...mesh.userData };
    return m;
  };
  const stones = clone(detail.getObjectByName("core_workout_garden_river_stones__garden_flamed_basalt"));
  const bed = clone(beds);
  const { position: original } = stones.geometry.attributes;
  const unchanged = original.array.slice();
  const rim = new THREE.Box3().setFromObject(shell.getObjectByName("core_workout_garden_rill__garden_flamed_basalt"));
  const root = new THREE.Group().add(stones, bed);
  await dressWorkoutGarden(root, new THREE.Group());
  const { position: p, normal: n } = stones.geometry.attributes;
  assert.equal(stones.userData.walk, "through");
  assert.equal(stones.geometry.index.count / 3, 720);
  const groups = Array.from({ length: p.count }, () => []);
  const indices = stones.geometry.index.array;
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      c = indices[i + 2];
    groups[a].push(b, c);
    groups[b].push(a, c);
    groups[c].push(a, b);
  }
  const seen = new Set(),
    rocks = [];
  const pos = (i) => new THREE.Vector3().fromBufferAttribute(p, i);
  const probe = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
  for (let i = 0; i < p.count; i++) {
    if (seen.has(i)) continue;
    const rock = new Set([i]);
    for (const j of rock) {
      seen.add(j);
      for (const k of groups[j]) rock.add(k);
    }
    const box = new THREE.Box3().setFromPoints([...rock].map(pos));
    if (box.min.z < 0 || box.max.x < 9) {
      for (const k of rock) assert.deepEqual(p.array.slice(k * 3, k * 3 + 3), unchanged.slice(k * 3, k * 3 + 3));
      continue;
    }
    assert.equal(rock.size, 42);
    assert.ok(rim.min.x - box.max.x > 0.035);
    assert.ok(box.min.y < 0.047 && box.min.y > 0.012 && box.max.y > 0.08);
    for (const k of rock) {
      assert.ok(Math.abs(new THREE.Vector3().fromBufferAttribute(n, k).length() - 1) < 0.001);
      probe.ray.origin.copy(pos(k)).y = 1;
      assert.ok(probe.intersectObject(bed, false).length > 0, "footprint is entirely on gravel");
    }
    rocks.push(rock);
  }
  assert.equal(rocks.length, 6);
  // A shared bounding box is fine. A triangle piercing the next rock isn't.
  const hit = new THREE.Vector3(),
    ray = new THREE.Ray();
  for (const rock of rocks)
    for (const i of rock)
      for (const j of groups[i]) {
        if (j < i) continue;
        ray.origin.copy(pos(i));
        ray.direction.subVectors(pos(j), ray.origin).normalize();
        const length = ray.origin.distanceTo(pos(j));
        for (let t = 0; t < indices.length; t += 3) {
          if (rock.has(indices[t]) || p.getZ(indices[t]) < 0 || p.getX(indices[t]) < 9) continue;
          if (ray.intersectTriangle(pos(indices[t]), pos(indices[t + 1]), pos(indices[t + 2]), false, hit)) {
            assert.ok(hit.distanceTo(ray.origin) > length);
          }
        }
      }
  for (const m of [bed, stones]) {
    m.material.dispose();
    m.geometry.dispose();
  }
});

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
  const stones = detail.getObjectByName("core_workout_garden_river_stones__garden_flamed_basalt");
  const probe = new THREE.Raycaster(),
    end = new THREE.Vector3();
  for (const mesh of sedges) {
    assert.equal(mesh.userData.walk, "through");
    const { position: p, normal: n, color: c } = mesh.geometry.attributes;
    assert.equal(c.itemSize, 4);
    assert.equal(c.count, p.count);
    const ids = mesh.geometry.index.array;
    for (let i = 0; i < ids.length; i++) {
      const a = ids[i],
        b = ids[i % 3 === 2 ? i - 2 : i + 1];
      if (p.getX(a) < 9 || p.getZ(a) < 0 || p.getZ(a) > 1.6) continue;
      probe.ray.origin.fromBufferAttribute(p, a);
      end.fromBufferAttribute(p, b);
      probe.ray.direction.subVectors(end, probe.ray.origin).normalize();
      probe.far = end.distanceTo(probe.ray.origin);
      assert.equal(probe.intersectObject(stones, false).length, 0, "a blade enters the basin stones");
    }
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
