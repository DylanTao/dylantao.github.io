import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createEstateDoors } from "../assets/js/home-scene/estate-doors.mjs";
import { loadNativeHouseModel, THREE } from "./helpers/coastal-native-avatar.mjs";

const manifest = JSON.parse(readFileSync(new URL("../assets/models/home/manifest.json", import.meta.url)));
const { scene } = await loadNativeHouseModel(manifest.shell, manifest);
const bath = manifest.rooms.find(({ id }) => id === "onsen");
const parts = [];
scene.traverse((o) => {
  if (!o.isMesh || !o.name.startsWith("core_ofuro_")) return;
  parts.push(o);
  o.material.side = THREE.DoubleSide;
});
const doors = createEstateDoors(scene, manifest.estateDoors);
const leaves = () => doors.evidence().doors.filter(({ id }) => id.startsWith("onsen-"));
const ray = new THREE.Raycaster();
function hits(origin, direction) {
  ray.set(new THREE.Vector3(...origin), new THREE.Vector3(...direction).normalize());
  return ray.intersectObjects(parts, false).map((h) => h.object);
}

test("the onsen sits behind glass and cedar with a glazed light well over the water", () => {
  assert.equal(leaves().length, 2);
  const center = [3.17, 3.65, 11.18];
  // The existing curved sandstone is the east wall. Check the three new sides
  // from the rim, the seated eye and just under the head of the enclosure.
  for (const y of [3.15, 3.65, 4.58, 4.81]) {
    for (const x of [2.15, 2.8, 3.52, 3.96]) {
      const origin = [x, y, center[2]];
      assert.ok(hits(origin, [0, 0, -1]).length, `seaward opening at ${origin}`);
      assert.ok(hits(origin, [0, 0, 1]).length, `hall opening at ${origin}`);
    }
    for (const z of [9.65, 11.18, 13.1]) assert.ok(hits([3.17, y, z], [-1, 0, 0]).length, `study opening at ${y},${z}`);
  }
  const horizon = hits([3.17, 4, 11.18], [0, 0, -1]);
  assert.ok(horizon.length && horizon.every((o) => o.userData.glazing), "no new rail through the view above the cedar guard");
  for (const x of [1.98, 2.46, 3.12, 3.98])
    for (const z of [9.8, 11.18, 12.9]) {
      const top = hits([x, 3.8, z], [0, 1, 0]);
      assert.ok(top.length && top.every((o) => o.userData.roomCeilingFor === "onsen"), "the whole roof lifts for the room view");
    }
  const shaft = hits([2.2, 5.737, 11.18], [0.4695, -0.8829, 0]);
  assert.ok(shaft[0]?.userData.glazing, "the light well looks through glass");
  const sightline = [2.30436, 4.1289, 9.49618];
  assert.equal(
    hits(
      sightline,
      [3.17, 3, 11.18].map((n, i) => n - sightline[i])
    ).length,
    0,
    "the opening camera sees the water"
  );
});

test("the two panels sense one doorway, clear the bather's route, then close behind the last visitor", () => {
  const pose = (position) => ({ active: true, position });
  const progress = () => leaves().map((leaf) => leaf.fraction);
  const side = pose([2.42, 2.6, 14.45]);
  doors.update(0.3, { walk: side });
  assert.deepEqual(progress(), [0.5, 0.5], "a diagonal approach moves the far panel too");
  doors.update(0.3, { walk: side });
  assert.deepEqual(progress(), [1, 1]);
  for (const position of bath.exitPath) {
    doors.update(0.65, { visitors: [pose(position)] });
    assert.deepEqual(progress(), [1, 1]);
  }
  for (const x of [2.65, 3.17, 3.69])
    for (const y of [2.64, 3.65, 4.64]) {
      assert.equal(hits([x, y, 12.44], [0, 0, 1]).length, 0, `obstruction at ${x},${y}`);
    }
  const hall = pose([3.17, 2.6, 15.2]);
  doors.update(0.65, { walk: hall, visitors: [pose(bath.egress)] });
  assert.deepEqual(progress(), [1, 1]);
  doors.update(0.65, { walk: hall, visitors: [pose(bath.actor)] });
  assert.deepEqual(progress(), [0, 0], "at rest in the bath, with the visitor back in the hall");
  doors.update(0.65, { walk: pose([3.17, 0, 13.43]) });
  assert.deepEqual(progress(), [0, 0], "passing underneath never trips the doors");
  doors.update(0, { walk: side, reduced: true });
  assert.deepEqual(progress(), [1, 1]);
  doors.update(0, { visitors: [pose(bath.actor)], reduced: true });
  assert.deepEqual(progress(), [0, 0]);
  doors.dispose();
});
