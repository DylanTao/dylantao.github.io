import test from "node:test";
import assert from "node:assert/strict";
import { loadNativeModel, THREE } from "./helpers/coastal-native-avatar.mjs";
import { dressWorkoutGarden } from "../assets/js/home-scene/deferred/workout-garden.mjs";
import { knitGarden } from "../assets/js/home-scene/deferred/garden-joint.mjs";

test("the terrace inlay joins the planted island to the rill without replacing either walk surface", async () => {
  const { scene: shell } = await loadNativeModel("home-shell.glb");
  const { scene: detail } = await loadNativeModel("detail-ocean-baths.glb");
  const lawn = shell.getObjectByName("core_workout_garden_lawn__coastal_bentgrass_turf");
  const bed = detail.getObjectByName("core_workout_garden_gravel_beds__garden_river_gravel");
  const snapshot = (mesh) => mesh.geometry.attributes.position.array.slice();
  const before = [snapshot(lawn), snapshot(bed)];
  assert.equal(knitGarden(detail, shell), undefined);
  await dressWorkoutGarden(detail, shell);
  assert.equal(knitGarden(detail, new THREE.Group()), undefined);
  const count = () => {
    let n = 0;
    detail.traverse((o) => {
      if (o.isMesh) n++;
    });
    return n;
  };
  const old = count();
  const joint = knitGarden(detail, shell);
  assert.ok(joint?.isMesh);
  assert.equal(joint.userData.walk, "through");
  assert.equal(joint.material.map, bed.material.map);
  assert.equal(knitGarden(detail, shell), undefined);
  assert.equal(count(), old + 1);
  assert.deepEqual([snapshot(lawn), snapshot(bed)], before);

  const {
    index,
    attributes: { position, normal, uv, color },
  } = joint.geometry;
  assert.ok(index.count / 3 < 3200);
  for (const a of [position, normal, uv, color]) {
    assert.equal(a.count, position.count);
    assert.ok(a.array.every(Number.isFinite));
  }
  const point = (i) => new THREE.Vector3().fromBufferAttribute(position, i);
  for (let i = 0; i < position.count; i++) assert.ok(Math.abs(1 - new THREE.Vector3().fromBufferAttribute(normal, i).length()) < 1e-4);
  for (let i = 0; i < index.count; i += 3) {
    const tri = new THREE.Triangle(...[0, 1, 2].map((j) => point(index.getX(i + j))));
    assert.ok(tri.getArea() > 1e-8);
  }

  const probe = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
  const heights = (x, z) => {
    probe.ray.origin.set(x, 2, z);
    return probe.intersectObject(joint, false).map((hit) => hit.point.y);
  };
  // The new chip course covers the old circular island including its exposed sides.
  const p = bed.geometry.attributes.position;
  const covered = (x, z) => heights(x, z).some((y) => Math.abs(y - 0.051) < 0.0001);
  const corners = new Set();
  for (let i = 0; i < p.count; i++) {
    if (!(p.getY(i) > 0.04 && p.getZ(i) > 0 && p.getX(i) > 9)) continue;
    corners.add([p.getX(i), p.getZ(i)].join(","));
    assert.ok(covered(p.getX(i), p.getZ(i)), "each old perimeter corner is covered");
  }
  assert.equal(corners.size, 16);
  for (let z = -0.57; z < 1.17; z += 0.04) {
    assert.ok(covered(10.246, z), "no white strip between bed and fountain");
    assert.ok(
      heights(10.51, z).every((y) => y < 0.1),
      "the pool surface and waterfall are clear"
    );
  }
  for (const [x, z] of [
    [3.65, -2],
    [5, -4.42],
    [9.97, -2],
    [7.745, 1.91],
  ]) {
    assert.ok(
      heights(x, z).some((y) => y > 0.01 && y < 0.045),
      "coping follows each edge of the lawn"
    );
  }
  assert.deepEqual(heights(5.37, -2.18), [], "the cork mat stays free");
  const blocks = shell.getObjectByName("core_workout_garden_rill__garden_flamed_basalt");
  const wall = new THREE.Box3().setFromObject(blocks).max.x;
  probe.ray.direction.set(1, 0, 0);
  for (const z of [-0.78, 0.02, 0.81]) {
    probe.ray.origin.set(10, 0.8, z);
    const face = probe.intersectObject(joint, false)[0].point;
    assert.ok(face.x > wall && face.x < 11, "screen fits behind the cascade and in front of the wall");
  }
});
