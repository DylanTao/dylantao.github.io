import test from "node:test";
import assert from "node:assert/strict";
import { loadNativeAvatar, THREE } from "./helpers/coastal-native-avatar.mjs";
import { createWalkPresence } from "../assets/js/home-scene/walk-presence.mjs";
import { createPacificUnderwater } from "../assets/js/home-scene/pacific-underwater.mjs";

function setup(model) {
  const reef = createPacificUnderwater(new THREE.Group(), {});
  const visitor = createWalkPresence({ renderer: { localClippingEnabled: false } });
  visitor.setSource(model.scene, model.animations);
  const body = visitor.object.getObjectByName("walk-avatar");
  const at = (distance, options = {}) => visitor.update({ active: true, reef, position: [0, -9, distance], velocity: [0, 1], eye: -7.8, ...options });
  const dispose = () => {
    visitor.dispose();
    reef.dispose();
  };
  return { visitor, body, at, dispose };
}

test("all five native bodies reach inside the portrait view, pull apart and let the land rig take over", async () => {
  for (const id of ["ghibli", "south-park", "rick-and-morty", "simpsons", "lizard"]) {
    const model = await loadNativeAvatar(id);
    const { visitor, body, at, dispose } = setup(model);
    const wrists = ["L", "R"].map((side) => body.getObjectByName("Hand" + side));
    const base = wrists.map((w) => w.quaternion.clone());
    const read = () => wrists.map((w) => w.getWorldPosition(new THREE.Vector3()));
    const original = model.scene.getObjectByName("HandL").quaternion.clone();
    at(0);
    at(0.472);
    const reach = read();
    assert.equal(visitor.evidence().stroke.effort, 1);
    for (const [i, w] of reach.entries()) {
      const depth = w.z - 0.472 - Math.min(0.14, visitor.opticalForwardOffset);
      assert.ok(w.x * (i ? 1 : -1) > 0.074 && Math.abs(w.x) < 0.105, id);
      assert.ok(depth > 0.29 && w.y < -7.84 && w.y > -7.95, id);
      const tip = wrists[i].localToWorld(new THREE.Vector3(0, 0.13, 0));
      assert.ok(Math.abs(tip.x) < ((tip.z - 0.472 - Math.min(0.14, visitor.opticalForwardOffset)) * Math.tan((31 * Math.PI) / 180) * 390) / 884, id);
    }
    at(1.18);
    assert.ok(read()[0].distanceTo(read()[1]) > reach[0].distanceTo(reach[1]) + 0.29, id);
    assert.equal(visitor.evidence().gaitTime, 0);
    assert.ok(model.scene.getObjectByName("HandL").quaternion.equals(original));
    const meshes = [];
    body.traverse((m) => {
      if (m.isMesh) meshes.push([m, m.material, m.visible]);
    });
    assert.throws(
      () =>
        visitor.withoutHead(() => {
          const shown = [];
          body.traverseVisible((m) => {
            if (m.isMesh) shown.push(m.material.customProgramCacheKey());
          });
          assert.deepEqual(shown, ["pacific-swimmer", "pacific-swimmer"]);
          throw Error("interrupted draw");
        }),
      /interrupted draw/
    );
    for (const [mesh, mat, visible] of meshes) {
      assert.equal(mesh.material, mat);
      assert.equal(mesh.visible, visible);
    }
    at(1.18, { reef: null, velocity: [0, 0] });
    assert.equal(body.visible, true);
    assert.equal(visitor.evidence().stroke, null);
    assert.ok(Math.abs(visitor.evidence().headCutHeight + 7.6) < 0.01);
    assert.equal(body.position.length(), 0);
    assert.equal(body.rotation.x, 0);
    wrists.forEach((w, i) => assert.ok(w.quaternion.angleTo(base[i]) < 1e-3, id));
    dispose();
  }
});

test("each surface stroke follows the wave through the reach and pull without following the camera", async () => {
  for (const id of ["ghibli", "south-park", "rick-and-morty", "simpsons", "lizard"]) {
    const { visitor, body, at, dispose } = setup(await loadNativeAvatar(id));
    const hand = (side) => body.getObjectByName("Hand" + side).getWorldPosition(new THREE.Vector3());
    const options = { surface: -0.43, eye: -7.4, pitch: -1.4 };
    const wave = options.eye + options.surface;
    try {
      at(0, options);
      assert.equal(visitor.evidence().floating, true);
      assert.ok(hand("L").y < wave - 0.2, id);
      at(0.472, options);
      const reach = hand("L");
      for (const wrist of [reach, hand("R")]) {
        assert.ok(wrist.y > wave && wrist.y < wave + 0.05, id);
        assert.ok(Math.abs(wrist.x) < 0.105, id);
      }
      const phase = visitor.evidence().stroke.phase;
      at(0.472, { ...options, pitch: 0.6, eye: options.eye + 0.1, surface: options.surface - 0.1 });
      assert.ok(hand("L").distanceTo(reach) < 1e-5, id);
      assert.equal(visitor.evidence().stroke.phase, phase);
      at(1.18, options);
      assert.ok(hand("L").y < wave && hand("L").distanceTo(hand("R")) > 0.46, id);
      at(1.18, { ...options, reduced: true, velocity: [0, 0] });
      assert.equal(visitor.evidence().stroke, null);
      assert.ok(hand("L").y < wave - 0.2, id);
      at(1.18, { reef: null, velocity: [0, 0] });
      assert.equal(visitor.evidence().floating, false);
      assert.equal(body.rotation.x, 0);
      assert.equal(body.position.length(), 0);
    } finally {
      dispose();
    }
  }
});

test("the stroke follows actual three-axis travel, ignores bobbing alone and settles when released", async () => {
  const { visitor, body, at, dispose } = setup(await loadNativeAvatar("ghibli"));
  at(0);
  at(0, { eye: -8 });
  assert.deepEqual(visitor.evidence().stroke, { phase: 0, effort: 0 });
  at(0.09, { eye: -8.4, pitch: -1.4, elapsed: 0.1 });
  assert.equal(body.visible, true);
  assert.ok(Math.abs(visitor.evidence().stroke.phase - Math.hypot(0.09, 0.4) / 2.36) < 1e-6);
  for (let i = 2; i <= 10; i++) at(0.09, { eye: -8.4, pitch: -1.4, elapsed: i / 10, velocity: [0, 0] });
  assert.equal(body.visible, false);
  assert.deepEqual(visitor.evidence().stroke, { phase: 0, effort: 0 });
  at(0.57, { reduced: true, eye: -8.4 });
  assert.equal(visitor.evidence().stroke.effort, 1);
  at(0.57, { reduced: true, eye: -8.4 });
  assert.equal(visitor.evidence().stroke.effort, 0);
  visitor.update({ active: false });
  assert.equal(visitor.evidence().stroke, null);
  assert.equal(visitor.object.visible, false);
  dispose();
});
