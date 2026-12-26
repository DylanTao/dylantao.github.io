import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "../assets/js/three.module.min.js";
import { createCameraField, createStudyArm } from "../assets/js/home-scene/camera-field.mjs";

test("a moving study bookcase and ladder protect the lens without leaving a wall behind", () => {
  const bookcase = new THREE.Mesh(new THREE.BoxGeometry(1.26, 2.1, 0.2));
  bookcase.userData.estateDoor = "study-bookcase";
  bookcase.position.set(-10.69, 1.09, 0.87);
  const ladder = new THREE.Mesh(new THREE.BoxGeometry(0.48, 4.67, 0.64));
  ladder.position.set(-11.9, 2.415, 8.05);
  const target = [-10.8, 1.8, 4.8];
  const arm = createStudyArm([bookcase], [ladder]);
  assert.ok(arm.limit(target, 3.16, 0, 4) < 3.6);
  assert.ok(arm.limit(target, 5.99, -0.1, 4) < 2.8);
  assert.equal(arm.limit(target, 2.7, 0.3, 4), 4, "the authored study view has no change");
  assert.equal(arm.limit(target, 3.16, 0, 2), 2);
  let last = arm.limit(target, 2.4, 0, 4);
  for (let i = 1; i <= 1400; i++) {
    const d = arm.limit(target, 2.4 + i * 0.001, 0, 4);
    assert.ok(Math.abs(d - last) < 0.013, "no jump at the edge of the pivot");
    last = d;
  }
  bookcase.rotation.y = Math.PI / 2;
  bookcase.position.x += 2;
  ladder.position.z += 2;
  arm.moved();
  assert.equal(arm.limit(target, 3.16, 0, 4), 4);
  assert.equal(arm.limit(target, 5.99, -0.1, 4), 4);
});

// Node has no module Worker, so the field runs its main-thread slices: the same hold and release.
const settle = async (tasks = 200) => {
  for (let i = 0; i < tasks; i++) await new Promise((resolve) => setTimeout(resolve, 0));
};

function scene() {
  const config = { rooms: [{ id: "study", target: [0, 1, 0], camera: { yaw: 0.4, pitch: 0.2, radius: 3 } }] };
  const world = new THREE.Group();
  const wall = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 0.3), new THREE.MeshBasicMaterial());
  wall.position.set(0, 1.5, -2);
  world.add(wall);
  return { config, world };
}

test("a held camera field voxelizes arriving models but classifies only once released", async () => {
  const { config, world } = scene();
  let classified = 0;
  const field = createCameraField({ config, world, onReady: () => classified++, hold: true });
  field.addRoot(world);
  await settle();
  assert.equal(classified, 0, "no full-grid classification while the arrival is still loading");
  assert.equal(field.ready, false);
  assert.equal(field.evidence().holding, true);
  field.release();
  await settle();
  assert.equal(classified, 1, "one classification for everything that arrived");
  assert.equal(field.ready, true);
  assert.equal(field.evidence().holding, false);
});

test("an unheld camera field classifies as each model arrives, as before", async () => {
  const { config, world } = scene();
  let classified = 0;
  const field = createCameraField({ config, world, onReady: () => classified++ });
  field.addRoot(world);
  await settle();
  assert.equal(classified, 1);
  assert.equal(field.ready, true);
});
