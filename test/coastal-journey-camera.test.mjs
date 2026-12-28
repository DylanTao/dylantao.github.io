import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { THREE, loadNativeAvatar } from "./helpers/coastal-native-avatar.mjs";
import { nativeGeometry, nativeHouseGeometry } from "./helpers/coastal-native-geometry.mjs";
import { collisionBounds, createCollisionGrid, ORBIT_DIRECTION, portraitFov } from "../assets/js/home-scene/camera.mjs";
import { roomArrival } from "../assets/js/home-scene/hour-shots.mjs";
import { roomRoute } from "../assets/js/home-scene/navigation.mjs";
import { createJourneyCamera, timeSupportedRoute } from "../assets/js/home-scene/room-journey.mjs";

const read = (file) => JSON.parse(readFileSync(new URL("../assets/models/home/" + file, import.meta.url)));
const config = read("manifest.json"),
  room = (id) => config.rooms.find((r) => r.id === id);
function route(from, to) {
  return roomRoute(config, room(from), room(to), room(from).walkActor ?? room(from).actor);
}

async function assertPortraitFits(place, animation, waterline = -Infinity) {
  const arrival = roomArrival(place, place, true);
  const { target, yaw, pitch, radius, fov, portrait } = arrival;
  const aspect = 0.39,
    camera = new THREE.PerspectiveCamera(portraitFov(fov, aspect, portrait), aspect, 0.01, 100);
  camera.position.set(...target).addScaledVector(new THREE.Vector3(...ORBIT_DIRECTION(yaw, pitch)), radius);
  camera.lookAt(...target);
  camera.updateMatrixWorld();
  const p = new THREE.Vector3();
  for (const { id } of config.avatars) {
    const { scene, animations } = await loadNativeAvatar(id);
    scene.position.fromArray(room(place).actor);
    scene.rotation.y = room(place).facing;
    const mixer = new THREE.AnimationMixer(scene);
    mixer.clipAction(THREE.AnimationClip.findByName(animations, animation)).play();
    mixer.update(1);
    scene.updateMatrixWorld(true);
    const frame = new THREE.Box3();
    scene.traverse((mesh) => {
      if (!mesh.isSkinnedMesh) return;
      for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
        mesh.getVertexPosition(i, p);
        p.applyMatrix4(mesh.matrixWorld);
        if (p.y >= waterline) frame.expandByPoint(p.project(camera));
      }
    });
    assert.ok(
      !frame.isEmpty() && frame.min.x > -0.94 && frame.max.x < 0.94 && frame.min.y > -0.94 && frame.max.y < 0.94 && frame.max.z < 1,
      id + " " + JSON.stringify(frame)
    );
  }
  return camera;
}

test("the manual portrait bedroom fits every delivered sleeping rig", async () => {
  await assertPortraitFits("sleep", "sleep");
});

test("the manual portrait bath keeps all five seated figures in shot from inside the glazing", async () => {
  const camera = await assertPortraitFits("onsen", "soak", 3);
  assert.equal(roomArrival("onsen", "study", true), roomArrival("onsen", "onsen", true));
  assert.ok(camera.position.z > 9.292 && camera.position.x > 1.917 && camera.position.y < 4.865);
});

test("the camera field includes the stair landing behind the rooms", () => {
  const bounds = collisionBounds(config);
  for (const [x, y, z] of config.navigation.stairs)
    assert.ok(z + 0.6 < bounds.max[2] && x > bounds.min[0] && x < bounds.max[0] && y + 2 < bounds.max[1]);
});

test("moving doors override the shot hold even in the final second", () => {
  const grid = createCollisionGrid({ min: [-8, -1, -8], max: [10, 6, 8], cell: 0.12 });
  grid.setFlags(new Uint8Array(grid.size.reduce((x, y) => x * y)));
  const walk = timeSupportedRoute({
    points: [
      [0, 0, 0],
      [5, 0, 0],
    ],
  });
  for (const time of [0.25, walk.duration - 0.5]) {
    const leaves = [],
      view = createJourneyCamera(walk, grid, leaves);
    const initial = view(0, 1.6);
    assert.equal(view(0.1, 1.6).eye, initial.eye);
    const { eye } = view(time, 1.6);
    const mid = eye.map((v, i) => 0.8 * v + 0.2 * view(time, 1.6).target[i]);
    leaves.push({ min: mid.map((x) => x - 0.15), max: mid.map((x) => x + 0.15) });
    const cut = view(time, 1.6);
    assert.ok(cut);
    assert.notDeepEqual(cut.eye, eye);
    assert.deepEqual(cut.eye, view(time, 0.39).eye);
    leaves.push(grid.bounds);
    assert.equal(view(time, 1.6), null);
  }
});

test("a stationary lens follows the walker without a zoom on each stride", () => {
  const grid = createCollisionGrid(collisionBounds(config));
  grid.setFlags(new Uint8Array(grid.size.reduce((x, y) => x * y)));
  for (const path of [route("study", "kitchen"), route("onsen", "kitchen")]) {
    const walk = timeSupportedRoute(path),
      view = createJourneyCamera(walk, grid);
    let last = null,
      cuts = 0;
    for (let t = 0; t < walk.duration; t += 0.05) {
      const frame = view(t, 1.6),
        [x, y, z] = walk.pose(t).position;
      assert.deepEqual(frame.target, [x, y + 1.02, z]);
      if (last?.eye === frame.eye) assert.equal(last.fov, frame.fov);
      else cuts++;
      last = frame;
    }
    assert.ok(cuts <= Math.ceil(walk.duration / 3));
  }
});

test("the lower aisle connects the study, table, stairs and gym without a rear-hall detour", () => {
  const lunch = route("study", "kitchen");
  const duration = timeSupportedRoute(lunch).duration;
  assert.ok(duration > 14 && duration < 15);
  for (const a of ["study", "sleep", "library", "lounge", "kitchen", "gym"])
    for (const b of ["kitchen", "gym", "onsen"]) {
      if (a === b) continue;
      const path = route(a, b);
      assert.deepEqual(path.points, [...route(b, a).points].reverse(), a + " to " + b);
      for (const [x, y, z] of path.points) if (!y && z >= 10.99) assert.equal(x, config.navigation.stairs[0][0]);
    }
});

// Sweep a 48 cm wide body along each changed connector. Work in a basis
// aligned with the segment so long diagonals don't include the sofa. Check
// the entire triangle against that box, including thin panels between samples.
test("the new lower-floor turns clear the delivered walls and both furniture levels", async () => {
  const passages = [];
  for (const id of ["gym", "onsen"]) {
    const path = route("study", id).points;
    const first = path.findIndex(([x, , z]) => x === -3.65 && z === 9.05);
    const last = path.findIndex(([x, , z]) => (id === "gym" ? x === 6.2 : z === 10.99));
    assert.ok(first >= 0 && last > first);
    for (let i = first; i < last; i++) {
      const [x, , z] = path[i],
        dx = path[i + 1][0] - x,
        dz = path[i + 1][2] - z;
      const local = new THREE.Matrix4().makeRotationY(-Math.atan2(dx, dz)).multiply(new THREE.Matrix4().makeTranslation(-x, 0, -z));
      // Start above the 24 mm rubber gym floor.
      const box = new THREE.Box3(new THREE.Vector3(-0.24, 0.025, -0.24), new THREE.Vector3(0.24, 1.91, Math.hypot(dx, dz) + 0.24));
      passages.push({ local, box, label: path[i] + " to " + path[i + 1] });
    }
  }
  const matrix = new THREE.Matrix4(),
    bounds = new THREE.Box3(),
    triangle = new THREE.Triangle(),
    corners = [triangle.a, triangle.b, triangle.c];
  function check(root) {
    root.updateMatrixWorld(true);
    root.traverse((mesh) => {
      if (!mesh.isMesh) return;
      const g = mesh.geometry,
        positions = g.attributes.position,
        count = g.index?.count ?? positions.count;
      if (!g.boundingBox) g.computeBoundingBox();
      for (const { local, box, label } of passages) {
        matrix.multiplyMatrices(local, mesh.matrixWorld);
        if (!box.intersectsBox(bounds.copy(g.boundingBox).applyMatrix4(matrix))) continue;
        for (let i = 0; i < count; i += 3) {
          for (let j = 0; j < 3; j++) corners[j].fromBufferAttribute(positions, g.index ? g.index.getX(i + j) : i + j).applyMatrix4(matrix);
          if (box.intersectsTriangle(triangle)) assert.fail(label + " hits " + mesh.name);
        }
      }
    });
  }
  for (const file of [config.shell, config.coast, ...config.rooms.map((r) => r.file), config.flora, config.hinterland?.file].filter(Boolean))
    check(await nativeHouseGeometry(file, config));
  const { items } = read("furniture/index.json");
  for (const anchor of config.furniture)
    for (const level of items[anchor.item].lods) {
      const root = await nativeGeometry("furniture/" + level.file);
      root.position.fromArray(anchor.position);
      root.rotation.y = anchor.yaw || 0;
      check(root);
    }
});
