import assert from "node:assert/strict";
import test from "node:test";
import { loadNativeModel, THREE } from "./helpers/coastal-native-avatar.mjs";
import { fitGymGlazing } from "../assets/js/home-scene/deferred/gym-glazing.mjs";
import { createWalkField } from "../assets/js/home-scene/colliders.mjs";

const { scene: shell } = await loadNativeModel("home-shell.glb");
const frame = shell.getObjectByName("core_workout_garden_retracting_frames__dark_bronze");
const glass = shell.getObjectByName("core_workout_garden_parked_glazing__facade_low-iron_glass");
const reveal = shell.getObjectByName("core_gym_front_frame");
const sill = shell.getObjectByName("core_passage_finish_gym_sill__ocean_lift_dry_bronze");
const span = Math.hypot(5, 3.7);
const dx = 5 / span,
  dz = 3.7 / span;
const origin = new THREE.Vector3(6, 0, 5.2);
const along = new THREE.Vector3(dx, 0, -dz),
  inward = new THREE.Vector3(dz, 0, dx);
const probe = new THREE.Raycaster();
function geometry(mesh) {
  const p = mesh.geometry.attributes.position;
  return Array.from({ length: p.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld));
}
function blocked(u, y) {
  probe.ray.origin.copy(origin).addScaledVector(along, u).addScaledVector(inward, -1.5);
  probe.ray.origin.y = y;
  probe.ray.direction.copy(inward);
  return probe.intersectObjects([glass, frame, reveal], false).length > 0;
}

test("the new fanlight seats against the delivered arch and the doors meet the stone threshold", () => {
  shell.updateMatrixWorld();
  const original = geometry(glass);
  assert.equal(original.length, 16);
  const oldLength = new THREE.Box3().setFromPoints(original.slice(0, 4)).getSize(new THREE.Vector3());
  assert.ok(Math.abs(4 * Math.hypot(oldLength.x, oldLength.z) - 4.18) < 0.003);
  const materials = [frame.material, glass.material];
  const previous = [reveal.geometry, sill.geometry];
  assert.equal(fitGymGlazing(shell, 0), true);
  const closed = glass.geometry;
  assert.equal(fitGymGlazing(shell, 0), true);
  assert.equal(glass.geometry, closed);
  assert.equal(frame.material, materials[0]);
  assert.equal(glass.material, materials[1]);
  assert.equal(reveal.geometry, previous[0]);
  assert.equal(sill.geometry, previous[1]);
  // Sample the actual underside of the glTF arch at each segment. Probe the
  // low seal, the joint with the head, and the full height of the fanlight.
  for (let i = 0; i < 96; i++) {
    const u = (span * (i + 0.5)) / 96;
    probe.ray.origin.copy(origin).addScaledVector(along, u);
    probe.ray.direction.set(0, 1, 0);
    const top = probe.intersectObject(reveal, false)[0].distance;
    assert.ok(top > 2.58 && top < 3.482);
    for (const y of [0.031, 0.034, 0.17, 1.4, 2.493, 2.503, 2.566, (top + 2.566) / 2, top - 0.002])
      assert.ok(blocked(u, y), "unsealed at " + u + ", " + y);
  }
  for (const p of geometry(sill)) {
    const distance = Math.abs(p.sub(origin).dot(inward));
    assert.ok(Math.abs(distance - 0.046) < 0.0073);
  }
  assert.equal(fitGymGlazing(new THREE.Group()), false);
});

test("six rigid panels fold clear of the stone return and leave the central passage open", () => {
  const widths = [];
  for (let i = 0; i <= 90; i++) {
    fitGymGlazing(shell, i / 90);
    const panes = geometry(glass).slice(-24);
    const stations = [];
    for (let j = 0; j < 6; j++) {
      const a = panes[j * 4],
        b = panes[j * 4 + 1];
      if (!i) widths.push(a.distanceTo(b));
      assert.ok(Math.abs(a.distanceTo(b) - widths[j]) < 0.00001);
      assert.ok(Math.min(a.x, b.x) > 6.07);
      // Extend from the glass to the outside corner of the 55 mm deep
      // leading stile. It should stay within the 42 mm jamb channel.
      const tangent = b.clone().sub(a).normalize();
      const corner = b.clone().sub(origin).addScaledVector(tangent, 0.027);
      const front = corner.dot(along) + Math.abs(tangent.dot(inward)) * 0.0275;
      assert.ok(front < span - 0.038);
      stations.push(a.clone().lerp(b, 0.5));
    }
    if (i === 90) {
      for (let j = 1; j < 6; j++) assert.ok(Math.abs(stations[j].distanceTo(stations[j - 1]) - 0.092) < 0.00001);
      for (let u = 1.44; u < 6.12; u += 0.04) for (const y of [0.05, 0.45, 1.25, 2.45]) assert.equal(blocked(u, y), false);
    }
  }
  const closedWidth = widths.reduce((sum, width) => sum + width + 2 * 0.027, 0);
  assert.ok(Math.abs(closedWidth + 0.82 + 0.08 - span) < 0.00001);
  assert.ok(frame.geometry.index.count / 3 < 1900);
  assert.equal(glass.geometry.index.count / 3, 110);
});

test("the walker's collision field follows the opening, including the folded glass", () => {
  shell.updateMatrixWorld();
  for (const open of [0, 1]) {
    fitGymGlazing(shell, open);
    const field = createWalkField({ min: [4, -0.5, 0], max: [13, 4, 7], cell: 0.108 });
    // Isolate the door from the equipment. The gym slab and lawn meet a level
    // plane in this test, with the actual threshold, metal and glazing on top.
    field.addTriangle(4, 0, 0, 4, 0, 7, 13, 0, 7);
    field.addTriangle(4, 0, 0, 13, 0, 7, 13, 0, 0);
    for (const mesh of [frame, glass, sill, shell.getObjectByName("core_passage_finish_gym_sill__honed_travertine")]) {
      field.addGeometry({ positions: mesh.geometry.attributes.position.array, index: mesh.geometry.index.array, matrix: mesh.matrixWorld.elements });
    }
    const cross = (u, side) => {
      const p = origin
        .clone()
        .addScaledVector(along, u)
        .addScaledVector(inward, side * 0.65);
      return field.move(p.x, p.z, 0, -side * 1.3 * inward.x, -side * 1.3 * inward.z);
    };
    for (const side of [1, -1]) {
      for (let u = 2; u < 5.7; u += 0.2) assert.equal(cross(u, side).blocked, !open);
    }
    assert.equal(cross(1.12, 1).blocked, true);
  }
});
