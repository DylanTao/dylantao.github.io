import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadNativeModel, loadNativeAvatar, repo, THREE } from "./helpers/coastal-native-avatar.mjs";
import { createLiftRig, fitLizardCuffs } from "../assets/js/home-scene/lift-rig.mjs";
import { createCardioStations } from "../assets/js/home-scene/gym-cardio.mjs";

// Slice the actual skinned edges across a 16 cm span, every centimetre.
// Compare the shirt bottom to the top of the hip-weighted waistband.
// Use the front and back independently so one side can't hide a gap.
function crossSections(mesh, shirt) {
  const {
    index,
    attributes: { position, skinIndex },
  } = mesh.geometry;
  const bone = mesh.skeleton.bones.findIndex((b) => b.name === (shirt ? "Spine" : "Hips"));
  const relevant = (i) => skinIndex.getX(i) === bone && (shirt ? position.getY(i) < 1 : position.getY(i) > 0.79);
  const vertices = new Map(),
    edges = [];
  const point = (i) => {
    if (!vertices.has(i)) vertices.set(i, new THREE.Vector3());
    return vertices.get(i);
  };
  for (let i = 0; i < index.count; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = index.getX(i + j),
        b = index.getX(i + ((j + 1) % 3));
      if (relevant(a) && relevant(b)) edges.push([point(a), point(b)]);
    }
  }
  return (hip, local) => {
    const mat = new THREE.Matrix4().multiplyMatrices(local, mesh.matrixWorld);
    for (const [i, p] of vertices) mesh.getVertexPosition(i, p).applyMatrix4(mat).sub(hip);
    const height = new Float64Array(34).fill(shirt ? Infinity : -Infinity);
    for (let [a, b] of edges) {
      if (a.x > b.x) [a, b] = [b, a];
      for (let k = Math.max(-8, Math.ceil(100 * a.x)); k <= Math.min(8, Math.floor(100 * b.x)); k++) {
        const u = b.x === a.x ? 0 : (k / 100 - a.x) / (b.x - a.x);
        const z = a.z + (b.z - a.z) * u;
        if (Math.abs(z) < 0.02) continue;
        const y = a.y + (b.y - a.y) * u,
          section = k + 8 + (z > 0 ? 17 : 0);
        height[section] = (shirt ? Math.min : Math.max)(height[section], y);
      }
    }
    return height;
  };
}

// A smooth flare can still pull long spikes from the row where the
// authored arm influences start. Check local edge stretch in bind space.
function checkTaper(source, fit) {
  const a = source.attributes.position,
    b = fit.attributes.position,
    index = source.index;
  const v = new THREE.Vector3(),
    w = new THREE.Vector3();
  const distance = (p, i, j) => v.fromBufferAttribute(p, i).distanceTo(w.fromBufferAttribute(p, j));
  for (let i = 0; i < index.count; i += 3) {
    for (let k = 0; k < 3; k++) {
      const x = index.getX(i + k),
        y = index.getX(i + ((k + 1) % 3));
      if (a.getY(x) > 1.05 && a.getY(y) > 1.05) continue;
      assert.ok(distance(b, x, y) <= 1.5 * distance(a, x, y) + 1e-6, `stretched shirt edge ${x}–${y}`);
    }
  }
}

test("rowing keeps the hem over both sides of the waistband without changing the walking shirt", async () => {
  const { avatars } = JSON.parse(readFileSync(new URL("assets/models/home/manifest.json", repo)));
  const root = (await loadNativeModel("room-gym.glb")).scene;
  const stations = createCardioStations(root);
  for (const { id } of avatars) {
    const actor = (await loadNativeAvatar(id)).scene;
    root.add(actor);
    fitLizardCuffs(actor, id);
    const rig = createLiftRig(actor, id);
    let shirt, pants;
    actor.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      if (o.material.name === "Sirui shirt") shirt = o;
      if (/charcoal shorts|olive trousers/.test(o.material.name)) pants = o;
    });
    const source = shirt.geometry,
      walking = shirt.clone();
    const saved = source.clone();
    const outline = (shirt.userData.inkOutline = { geometry: source });
    const hem = crossSections(shirt, true),
      band = crossSections(pants, false);
    const pelvis = actor.getObjectByName("Hips");
    let fit;
    function station(t, activity = "rowing", moving = true) {
      const pose = stations.update(activity, t, 1 / 48, { moving, reduced: !moving, avatar: id });
      actor.position.copy(pose.origin);
      actor.rotation.y = pose.facing;
      actor.updateMatrixWorld(true);
      rig.applyStation(pose);
      root.updateMatrixWorld(true);
    }
    // As in the controller, release the previous pose before the mixer.
    for (let k = 0; k <= 120; k++) {
      rig.release();
      assert.equal(shirt.geometry, source);
      assert.equal(outline.geometry, source);
      station(k / 48);
      fit ??= shirt.geometry;
      if (k === 0) checkTaper(source, fit);
      assert.notEqual(fit, source);
      assert.equal(shirt.geometry, fit);
      assert.equal(outline.geometry, fit);
      assert.equal(walking.geometry, source);
      const local = actor.matrixWorld.clone().invert();
      const hip = pelvis.getWorldPosition(new THREE.Vector3()).applyMatrix4(local);
      const top = band(hip, local),
        bottom = hem(hip, local);
      for (let i = 0; i < 34; i++) {
        const overlap = top[i] - bottom[i];
        assert.ok(overlap > 0.01 && overlap < 0.05, `${id} frame ${k} ${i < 17 ? "back" : "front"} section ${i % 17}: ${overlap * 1000} mm`);
      }
    }
    station(0, "riding");
    assert.equal(shirt.geometry, source);
    station(0, "rowing", false);
    assert.equal(shirt.geometry, fit);
    rig.release();
    for (const key of ["position", "normal", "skinIndex", "skinWeight"]) assert.deepEqual(source.attributes[key].array, saved.attributes[key].array);
    let disposed = 0;
    fit.addEventListener("dispose", () => disposed++);
    source.dispose();
    assert.equal(disposed, 1);
    actor.removeFromParent();
  }
});
