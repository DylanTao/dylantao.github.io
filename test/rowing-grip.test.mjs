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
  const handle = root.getObjectByName("gym_cardio_rower_handle");
  const rest = handle.quaternion.clone();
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
    const source = skin.geometry;
    const outline = (skin.userData.inkOutline = { geometry: source });
    const originalSkin = source.clone();
    let fitted;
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
      assert.equal(skin.geometry, source);
      assert.equal(outline.geometry, source);
      pose(t);
      fitted ??= skin.geometry;
      assert.equal(skin.geometry, fitted);
      assert.equal(outline.geometry, fitted);
      const mat = rubber.matrixWorld.clone().invert().multiply(skin.matrixWorld);
      const contacts = new Set();
      const wrapped = { L: 0, R: 0 };
      for (const { i, name, side } of vertices) {
        skin.getVertexPosition(i, point).applyMatrix4(mat);
        let gap = -Infinity;
        for (const face of planes[side]) gap = Math.max(gap, face.distanceToPoint(point));
        assert.ok(gap > -0.0025, `${id} ${name} at ${t}s cuts into the grip by ${-gap * 1000} mm`);
        if (gap <= 0) contacts.add(name);
        // Test the underside in the rolling sleeve frame. The open hands
        // touched the top but every fingertip sat clear of the rubber.
        if (point.y < -0.009 && gap < 0.003) wrapped[side]++;
      }
      for (const side of ["L", "R"]) {
        // The anatomical hand axis is local +Y. Measure the full 3D angle
        // and the side view separately because the grip is narrower than
        // the shoulders and the elbows flare out to clear the knees.
        const hand = actor.getObjectByName("Hand" + side);
        const elbow = actor.getObjectByName("Forearm" + side);
        const arm = hand.getWorldPosition(new THREE.Vector3()).sub(elbow.getWorldPosition(new THREE.Vector3()));
        const palm = new THREE.Vector3(0, 1, 0).applyQuaternion(hand.getWorldQuaternion(new THREE.Quaternion()));
        const bend = THREE.MathUtils.radToDeg(arm.angleTo(palm));
        const shoulder = actor.getObjectByName("Arm" + side).getWorldPosition(new THREE.Vector3());
        const flex = THREE.MathUtils.radToDeg(arm.angleTo(shoulder.sub(elbow.getWorldPosition(new THREE.Vector3()))));
        assert.ok(flex < 165, `${id} ${side} at ${t}s straightens the elbow to ${flex} degrees`);
        const pitch = THREE.MathUtils.radToDeg(arm.setX(0).angleTo(palm.setX(0)));
        assert.ok(bend < (t === 0.95 ? 35 : 43), `${id} ${side} at ${t}s bends ${bend} degrees`);
        assert.ok(pitch < 12, `${id} ${side} at ${t}s pitches ${pitch} degrees`);
        assert.ok(contacts.has("Hand" + side), `${id} palm ${side} at ${t}s`);
        if (!fingers.length) assert.ok(wrapped[side] >= 6, `${id} ${side} at ${t}s did not wrap the handle`);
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
    assert.ok(handle.quaternion.equals(rest));
    assert.equal(skin.geometry, source);
    assert.equal(outline.geometry, source);
    if (!fingers.length) {
      assert.ok(fitted !== source);
      for (const key of ["position", "normal", "skinIndex", "skinWeight"])
        assert.deepEqual(source.attributes[key].array, originalSkin.attributes[key].array);
      const { position, normal } = fitted.attributes;
      const unchanged = new THREE.Vector3();
      for (let i = 0; i < position.count; i++) {
        if (!skin.skeleton.bones[skinIndex.getX(i)].name.startsWith("Hand")) {
          for (const attribute of [position, normal]) {
            const original = attribute === position ? source.attributes.position : source.attributes.normal;
            assert.ok(point.fromBufferAttribute(original, i).equals(unchanged.fromBufferAttribute(attribute, i)));
          }
        } else assert.ok(Math.abs(point.fromBufferAttribute(normal, i).length() - 1) < 1e-4);
      }
      let disposed = 0;
      fitted.addEventListener("dispose", () => disposed++);
      source.dispose();
      assert.equal(disposed, 1);
    } else assert.equal(fitted, source);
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
