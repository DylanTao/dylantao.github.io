import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import test from "node:test";
import { loadNativeAvatar, loadNativeModel, repo, THREE } from "./helpers/coastal-native-avatar.mjs";
import { createLiftRig, fitLizardCuffs } from "../assets/js/home-scene/lift-rig.mjs";
import { createCardioStations } from "../assets/js/home-scene/gym-cardio.mjs";

// Test the two convex rubber sleeves in their own frame, including the flat
// facets and end caps. A solved wrist alone cannot show whether a fingertip
// floats over the handle or passes through it.
function gripPlanes(mesh) {
  const {
    index,
    attributes: { position },
  } = mesh.geometry;
  const planes = { L: [], R: [] };
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((j) => new THREE.Vector3().fromBufferAttribute(position, index.getX(i + j)));
    const plane = new THREE.Plane().setFromCoplanarPoints(a, b, c);
    if (!plane.normal.lengthSq()) continue;
    const sign = Math.sign(a.x);
    if (plane.distanceToPoint(new THREE.Vector3(sign * 0.14, 0, 0)) > 0) plane.negate();
    planes[sign > 0 ? "L" : "R"].push(plane);
  }
  return planes;
}

test("both palms and all articulated fingertips stay against the rubber through the stroke and release on exit", async () => {
  const { avatars } = JSON.parse(readFileSync(new URL("assets/models/home/manifest.json", repo)));
  const root = (await loadNativeModel("room-gym.glb")).scene;
  const stations = createCardioStations(root);
  const rubber = root.getObjectByName("gym_cardio_rower_handle_2");
  const planes = gripPlanes(rubber);
  const point = new THREE.Vector3();
  for (const { id } of avatars) {
    const actor = (await loadNativeAvatar(id)).scene;
    root.add(actor);
    fitLizardCuffs(actor, id);
    const rig = createLiftRig(actor, id);
    let skin;
    actor.traverse((o) => {
      if (o.isSkinnedMesh && o.material.name === "skin" && o.name !== "SiruiEyelids") skin = o;
    });
    const fingers = skin.skeleton.bones.filter((bone) => bone.name.startsWith("HandFinger"));
    const vertices = [];
    const { skinIndex } = skin.geometry.attributes;
    for (let i = 0; i < skinIndex.count; i++) {
      const name = skin.skeleton.bones[skinIndex.getX(i)].name;
      if (name.startsWith("Hand")) vertices.push({ i, name, side: name.at(-1) });
    }
    function pose(t, activity = "rowing") {
      const p = stations.update(activity, t, 1 / 48, { moving: true, reduced: false, avatar: id });
      actor.position.copy(p.origin);
      actor.rotation.y = p.facing;
      actor.updateMatrixWorld(true);
      rig.applyStation(p);
      root.updateMatrixWorld(true);
    }
    // Sample at 48 Hz, plus one instant in each phase and the exact change of direction.
    const times = Array.from({ length: 121 }, (_, i) => i / 48);
    times.push(0.475, 0.95, 1.7);
    for (const t of times) {
      rig.release();
      pose(t);
      const mat = rubber.matrixWorld.clone().invert().multiply(skin.matrixWorld);
      const contacts = new Set();
      for (const { i, name, side } of vertices) {
        skin.getVertexPosition(i, point).applyMatrix4(mat);
        let gap = -Infinity;
        for (const face of planes[side]) gap = Math.max(gap, face.distanceToPoint(point));
        assert.ok(gap > -0.0025, `${id} ${name} at ${t}s cuts into the grip by ${-gap * 1000} mm`);
        if (gap <= 0) contacts.add(name);
      }
      for (const side of ["L", "R"]) {
        assert.ok(contacts.has("Hand" + side), `${id} palm ${side} at ${t}s`);
        if (id === "ghibli")
          for (const digit of ["0", "1", "2", "3", "thumb"])
            assert.ok(contacts.has("HandFinger" + digit + "1" + side), `finger ${digit}${side} at ${t}s`);
      }
    }
    rig.release();
    const wrists = ["HandL", "HandR"].map((name) => actor.getObjectByName(name));
    const saved = wrists.map((bone) => bone.quaternion.clone());
    pose(0);
    pose(0.95);
    pose(0, "riding");
    wrists.forEach((bone, i) => assert.ok(bone.quaternion.equals(saved[i]), id + " " + bone.name));
    rig.release();
    if (fingers.length) {
      fingers[0].rotateX(0.2);
      const original = fingers.map((b) => b.quaternion.clone());
      for (const leave of [() => rig.release(), () => pose(0, "riding")]) {
        pose(0);
        pose(0.95);
        leave();
        fingers.forEach((b, i) => assert.ok(b.quaternion.equals(original[i]), b.name));
      }
    }
    root.remove(actor);
  }
});
