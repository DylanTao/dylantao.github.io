import test from "node:test";
import assert from "node:assert/strict";
import { THREE, loadNativeModel } from "./helpers/coastal-native-avatar.mjs";
import { fitTyping } from "../assets/js/home-scene/character-performance.mjs";

// Vertices weighted across the joint are the ones lost during a severe
// twist. The low-poly avatar uses 1/6 and 5/6 instead of a half-weight row.
function seam(skin, name, parent, threshold) {
  const { skinIndex, skinWeight } = skin.geometry.attributes;
  const bones = skin.skeleton.bones;
  const child = bones.findIndex((b) => b.name === name);
  const base = bones.findIndex((b) => b.name === parent);
  const point = new THREE.Vector3(),
    centre = new THREE.Vector3();
  const joint = bones[child];
  assert.equal(joint.parent, bones[base]);
  joint.getWorldPosition(centre);
  const radius = (i) => skin.getVertexPosition(i, point).applyMatrix4(skin.matrixWorld).distanceTo(centre);
  const samples = [];
  for (let i = 0; i < skinIndex.count; i++) {
    let a = 0,
      b = 0;
    for (let j = 0; j < 4; j++) {
      const index = skinIndex.getComponent(i, j);
      if (index === child) a += skinWeight.getComponent(i, j);
      if (index === base) b += skinWeight.getComponent(i, j);
    }
    if (Math.min(a, b) >= threshold && a + b >= 0.999 && radius(i) > 0.005) samples.push([i, radius(i)]);
  }
  assert.ok(samples.length >= 20, name);
  return () => {
    joint.getWorldPosition(centre);
    const ratios = samples.map(([i, rest]) => radius(i) / rest).sort((a, b) => a - b);
    return ratios[Math.floor(ratios.length / 2)];
  };
}

test("typing keeps volume at both wrists and elbows without moving any finger joint", async (t) => {
  for (const id of ["ghibli", "lizard", "simpsons", "south-park", "rick-and-morty"]) {
    const { scene, animations } = await loadNativeModel(`sirui-${id}.glb`);
    const clip = animations.find((c) => c.name === "typing");
    const original = clip.tracks.map((t) => t.values.slice());
    const fitted = fitTyping(clip);
    for (const other of animations) if (other !== clip) assert.equal(fitTyping(other), other);
    assert.equal(fitTyping(fitted), fitted);
    assert.equal(fitted.tracks.filter((track, i) => track !== clip.tracks[i]).length, 4);
    clip.tracks.forEach((t, i) => assert.deepEqual(t.values, original[i]));
    let skin;
    scene.traverse((o) => {
      if (o.isSkinnedMesh && o.material.name === "skin" && o.geometry.attributes.position.count > 1000) skin = o;
    });
    scene.updateMatrixWorld(true);
    const measurements = ["L", "R"].flatMap((side) => [
      seam(skin, "Hand" + side, "Forearm" + side, id === "lizard" ? 0.15 : 0.4),
      seam(skin, "Forearm" + side, "Arm" + side, id === "lizard" ? 0.15 : 0.4),
    ]);
    const hands = skin.skeleton.bones.filter((b) => b.name.startsWith("Hand"));
    // Four rigs use rigid palms. The articulated mesh adds ten digit
    // joints on each side. Compare every joint actually present.
    assert.equal(hands.length, id === "ghibli" ? 22 : 2);
    const mixer = new THREE.AnimationMixer(scene);
    const frames = [];
    const evalPose = (time) => {
      mixer.setTime(time);
      scene.updateMatrixWorld(true);
      return hands.map((b) => b.matrixWorld.clone());
    };
    const times = clip.tracks.find((t) => t.name === "HandL.quaternion").times;
    assert.equal(times.length, 97);
    mixer.clipAction(clip).play();
    for (let i = 0; i < times.length - 1; i++) {
      for (const at of [times[i], (times[i] + times[i + 1]) / 2]) frames.push([at, evalPose(at)]);
    }
    mixer.stopAllAction();
    mixer.clipAction(fitted).play();
    const min = [1, 1, 1, 1];
    let drift = 0;
    for (const [at, expected] of frames) {
      evalPose(at).forEach((m, i) => {
        m.elements.forEach((v, k) => {
          drift = Math.max(drift, Math.abs(v - expected[i].elements[k]));
        });
      });
      measurements.forEach((read, i) => {
        min[i] = Math.min(min[i], read());
      });
    }
    assert.ok(drift < 0.00001, id + " hand transform " + drift);
    assert.ok(
      min.every((r) => r > 0.7),
      id + " seam ratios " + min
    );
    t.diagnostic(id + " minimum median radii L wrist/elbow, R wrist/elbow " + min.map((r) => r.toFixed(3)).join(", "));
  }
});
