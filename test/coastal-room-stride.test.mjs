import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { THREE, loadNativeAvatar, repo } from "./helpers/coastal-native-avatar.mjs";
import { roomRoute } from "../assets/js/home-scene/navigation.mjs";
import { createRoomStride } from "../assets/js/home-scene/planted-feet.mjs";
import { timeSupportedRoute } from "../assets/js/home-scene/room-journey.mjs";

const read = (name) => JSON.parse(fs.readFileSync(new URL("assets/models/home/" + name + ".json", repo)));
const config = read("manifest"),
  contacts = read("character-contacts");
const room = (id) => config.rooms.find((r) => r.id === id);
const route = roomRoute(config, room("study"), room("kitchen"), room("study").walkActor);
const path = timeSupportedRoute(route);

// Follow the actual sole vertices, including the long feet on the simplest rig.
function sole(actor) {
  const feet = { L: [], R: [] },
    point = new THREE.Vector3();
  actor.traverse((mesh) => {
    if (!mesh.isSkinnedMesh) return;
    const { skinIndex, skinWeight } = mesh.geometry.attributes;
    for (let i = 0; i < skinIndex.count; i++) {
      let k = 0;
      for (let j = 1; j < 4; j++) if (skinWeight.getComponent(i, j) > skinWeight.getComponent(i, k)) k = j;
      const name = mesh.skeleton.bones[skinIndex.getComponent(i, k)].name.replaceAll(".", "");
      if (/^Foot[LR]$/.test(name)) feet[name.at(-1)].push([mesh, i]);
    }
  });
  for (const patch of Object.values(feet)) assert.ok(patch.length > 100);
  return (side) => feet[side].reduce((y, [mesh, i]) => Math.min(y, mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld).y), Infinity);
}

test("the study turn holds each planted sole still while the body turns through two corners", async () => {
  for (const { id } of config.avatars) {
    const { scene: actor, animations } = await loadNativeAvatar(id);
    const clip = animations.find((c) => c.name === "walk"),
      mixer = new THREE.AnimationMixer(actor),
      walk = mixer.clipAction(clip).play();
    const stride = createRoomStride(actor, contacts.avatars[id].lounge.legs, route, clip.duration);
    const floor = sole(actor),
      hips = actor.getObjectByName("Hips"),
      plants = new Map();
    const legs = [];
    actor.traverse((b) => {
      if (b.isBone && /^(Thigh|Shin|Foot)[.]?[LR]$/.test(b.name)) legs.push(b);
    });
    let last,
      peak = 0,
      maxYaw = 0;
    for (let i = 0; i < 220; i++) {
      const time = 0.41 + i / 60,
        sample = path.pose(time);
      walk.time = (time * 2.64) % clip.duration;
      mixer.update(0);
      actor.position.fromArray(sample.position);
      actor.rotation.y = sample.facing;
      const height = hips.position.y,
        before = legs.map((b) => b.quaternion.clone());
      const result = stride.apply(sample);
      assert.equal(result?.length, 2, id);
      assert.deepEqual(actor.position.toArray(), sample.position);
      const yaw = actor.rotation.y;
      if (last) {
        assert.ok(Math.acos(Math.cos(yaw - last.yaw)) < 0.07);
        assert.ok(Math.abs(hips.position.y - last.y) < 0.012);
      }
      last = { yaw, y: hips.position.y };
      maxYaw = Math.max(maxYaw, yaw);
      const cycle = Math.round((time * 2.64 * 4) / clip.duration);
      const foot = cycle % 2 ? "R" : "L";
      for (const leg of result) {
        assert.equal(leg.weight, 1);
        assert.ok(leg.drift < 1e-6 && leg.reachViolation === 0);
        const y = floor(leg.side);
        assert.ok(y >= 0 && y < 0.057, id);
        peak = Math.max(peak, y);
        if (leg.side !== foot) continue;
        assert.ok(y <= 0.001);
        const transform = actor.getObjectByName("Foot" + foot).matrixWorld;
        if (!plants.has(cycle)) plants.set(cycle, transform.clone());
        const original = plants.get(cycle);
        transform.elements.forEach((v, j) => assert.ok(Math.abs(v - original.elements[j]) < 1e-6, id));
      }
      stride.restore();
      assert.equal(hips.position.y, height);
      legs.forEach((b, j) => assert.ok(b.quaternion.equals(before[j])));
    }
    assert.ok(maxYaw > 1.4 && last.yaw < 0.1 && plants.size >= 10 && peak > 0.054);
  }
});

test("level steps hand back the pose at transfers, risers and the kitchen switchback", async () => {
  const id = "ghibli",
    { scene, animations } = await loadNativeAvatar(id);
  const duration = animations.find((c) => c.name === "walk").duration,
    legs = contacts.avatars[id].lounge.legs;
  assert.equal(createRoomStride(scene, null, route, duration), null);
  const stride = createRoomStride(scene, legs, route, duration);
  assert.equal(stride.apply({ ...path.pose(1), transfer: "arrival" }), null);
  assert.equal(stride.apply({ ...path.pose(1), onStairs: true }), null);
  assert.equal(stride.apply(path.pose(0)), null);
  // Keep exercising the original switchback after shortening the lunch walk.
  const pivot = {
    points: [
      [-3.65, 0, 9.05],
      [-3.65, 0, 13.6],
      [-3.45, 0, 13.6],
      [-3.45, 0, 6.6],
    ],
  };
  const old = timeSupportedRoute(pivot);
  assert.equal(createRoomStride(scene, legs, pivot, duration).apply(old.pose((old.times[1] + old.times[2]) / 2)), null);
});
