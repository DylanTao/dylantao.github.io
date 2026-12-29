import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { THREE, loadNativeModel } from "./helpers/coastal-native-avatar.mjs";
import { createCharacterPerformance, fitTyping } from "../assets/js/home-scene/character-performance.mjs";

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
    assert.deepEqual(
      fitted.tracks
        .filter((track, i) => track !== clip.tracks[i])
        .map((t) => t.name)
        .sort(),
      ["ForearmL.quaternion", "ForearmR.quaternion", "HandL.quaternion", "HandR.quaternion", "Head.quaternion"]
    );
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

test("both eyes stay on the main display through the typing loop in all seven looks", async () => {
  const { scene: study } = await loadNativeModel("room-study.glb");
  let glass;
  study.traverse((o) => {
    if (o.material?.name === "monitor screen glass") glass = o;
  });
  study.updateMatrixWorld(true);
  glass.material.side = THREE.DoubleSide;
  const { actor, facing } = JSON.parse(readFileSync(new URL("../assets/models/home/manifest.json", import.meta.url))).rooms.find(
    (r) => r.id === "study"
  );
  const ray = new THREE.Raycaster();
  for (const id of ["ghibli", "lizard", "simpsons", "south-park", "rick-and-morty"]) {
    const { scene, animations } = await loadNativeModel(`sirui-${id}.glb`);
    scene.position.fromArray(actor);
    scene.rotation.y = facing;
    const mixer = new THREE.AnimationMixer(scene);
    mixer.clipAction(fitTyping(animations.find((c) => c.name === "typing"))).play();
    const performance = createCharacterPerformance(scene, id);
    const eyes = ["EyeL", "EyeR"].map((name) => scene.getObjectByName(name));
    const signatures = new Set();
    const sample = (look, t, dt) => {
      performance.restore();
      mixer.setTime(t);
      performance.update(dt, { active: dt > 0, clip: "typing", look });
      scene.updateMatrixWorld(true);
      for (const eye of eyes) {
        eye.getWorldPosition(ray.ray.origin);
        eye.getWorldDirection(ray.ray.direction);
        const hit = ray.intersectObject(glass, false)[0];
        assert.ok(hit, `${id} ${look} ${t} missed the glass`);
        // The two monitors and laptop share one mesh. Only the middle
        // window contains the function body of pacific.js.
        const { y, z } = hit.point;
        assert.ok(y > 1.1 && y < 1.36 && z > 4.45 && z < 5.25, `${id} ${look} ${t} at ${y}, ${z}`);
      }
      return performance.evidence().eye;
    };
    for (const look of ["realistic", "cosmic", "field-guide", "silkscreen", "pencil", "paint", "thermal"]) {
      assert.deepEqual(sample(look, 1, 0), [0, 0]);
      const scan = [];
      for (let i = 0; i < 120; i++) scan.push(sample(look, i / 12, 1 / 12));
      assert.ok(Math.max(...scan.map(([x]) => x)) - Math.min(...scan.map(([x]) => x)) > 0.2);
      signatures.add(JSON.stringify(scan));
    }
    assert.equal(signatures.size, 7);
  }
});
