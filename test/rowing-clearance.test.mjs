import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadNativeModel, loadNativeAvatar, repo, THREE } from "./helpers/coastal-native-avatar.mjs";
import { createLiftRig, fitLizardCuffs } from "../assets/js/home-scene/lift-rig.mjs";
import { createCardioStations } from "../assets/js/home-scene/gym-cardio.mjs";

// A wrist target can be perfect while the forearm goes through the knee.
// Project both surfaces onto a few oblique axes in the actor's frame.
// A gap along any one axis bounds the true separation from below. The
// left and right arms use mirrored planes so each can pass its own knee.
function separation(actor) {
  const arms = [],
    legs = [];
  actor.traverse((mesh) => {
    if (!mesh.isSkinnedMesh) return;
    const { position, skinIndex } = mesh.geometry.attributes;
    const pants = /trousers|shorts/.test(mesh.material.name);
    if (!pants && mesh.material.name !== "skin") return;
    const upper = [],
      lower = [];
    for (let i = 0; i < position.count; i++) {
      const name = mesh.skeleton.bones[skinIndex.getX(i)].name;
      if (pants || /^(Thigh|Shin)/.test(name)) lower.push(i);
      else if (/^(Arm|Forearm|Hand)/.test(name)) upper.push(i);
    }
    if (lower.length) legs.push({ mesh, ids: lower });
    if (upper.length) arms.push({ mesh, ids: upper });
  });
  assert.ok(arms.length && legs.length);
  const axes = [
    [0.7, 0.2],
    [0.7, 0.1],
    [0.7, 0],
    [0.6, 0.2],
    [0.5, 0.2],
    [0.4, 0.1],
    [0.3, -0.1],
    [0.5, -0.15],
    [0.4, -0.25],
  ].map(([x, z]) => new THREE.Vector3(x, 1, z).normalize());
  const local = new THREE.Matrix4(),
    mat = new THREE.Matrix4(),
    point = new THREE.Vector3();
  function project(parts, near) {
    const bounds = axes.map(() => (near ? Infinity : -Infinity));
    for (const { mesh, ids } of parts) {
      mat.multiplyMatrices(local, mesh.matrixWorld);
      for (const i of ids) {
        mesh.getVertexPosition(i, point).applyMatrix4(mat);
        if (near && point.x * mesh.geometry.attributes.position.getX(i) <= 0) assert.fail("arm crossed the midline");
        point.x = Math.abs(point.x);
        for (let j = 0; j < axes.length; j++) {
          const p = point.dot(axes[j]);
          bounds[j] = near ? Math.min(bounds[j], p) : Math.max(bounds[j], p);
        }
      }
    }
    return bounds;
  }
  return () => {
    local.copy(actor.matrixWorld).invert();
    const above = project(arms, true),
      below = project(legs, false);
    return Math.max(...above.map((v, i) => v - below[i]));
  };
}

test("both arms clear the clothed knees during a whole stroke on all five figures", async (t) => {
  const config = JSON.parse(readFileSync(new URL("assets/models/home/manifest.json", repo)));
  const room = (await loadNativeModel("room-gym.glb")).scene;
  const stations = createCardioStations(room);
  const handle = room.getObjectByName("gym_cardio_rower_handle");
  const anchor = room.getObjectByName("gym_cardio_rower_cord").position;
  for (const { id } of config.avatars) {
    const actor = (await loadNativeAvatar(id)).scene;
    room.add(actor);
    fitLizardCuffs(actor, id);
    const rig = createLiftRig(actor, id);
    const measure = separation(actor);
    let minimum = Infinity;
    for (let i = 0; i <= 120; i++) {
      rig.release();
      const pose = stations.update("rowing", i / 48, 1 / 48, { moving: true, reduced: false, avatar: id });
      actor.position.copy(pose.origin);
      actor.rotation.y = pose.facing;
      actor.updateMatrixWorld(true);
      const contacts = rig.applyStation(pose);
      room.updateMatrixWorld(true);
      const gap = measure();
      minimum = Math.min(minimum, gap);
      assert.ok(gap > 0.005, `${id} frame ${i} only ${1000 * gap} mm of separation`);
      assert.ok(Math.max(...contacts.hands, ...contacts.feet) < 0.001);
      // The tether must pull back from the shroud throughout the drive.
      assert.ok(handle.position.z - anchor.z > 0.05);
    }
    // The longest pull falls between the samples above. Keep a little
    // bend in the legs without forcing the feet off the heel plates.
    rig.release();
    const finish = stations.update("rowing", 0.95, 1 / 48, { moving: true, reduced: false, avatar: id });
    const contacts = rig.applyStation(finish);
    room.updateMatrixWorld(true);
    assert.equal(finish.rowingDrive, 1);
    assert.ok(Math.max(...contacts.hands, ...contacts.feet) < 0.001);
    assert.ok(measure() > 0.005);
    const joint = (name) => actor.getObjectByName(name).getWorldPosition(new THREE.Vector3());
    for (const side of ["L", "R"]) {
      const knee = joint("Shin" + side);
      const thigh = joint("Thigh" + side).sub(knee);
      const shin = joint("Foot" + side).sub(knee);
      const degrees = THREE.MathUtils.radToDeg(thigh.angleTo(shin));
      assert.ok(degrees >= 155 && degrees <= 168, `${id} ${side} knee at finish: ${degrees}`);
    }
    t.diagnostic(`${id} minimum separation at least ${(1000 * minimum).toFixed(1)} mm`);
    actor.removeFromParent();
  }
});
