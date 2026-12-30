import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const load = (f) => import(pathToFileURL(resolve(f)));
const { loadNativeAvatar, loadNativeModel, repo, THREE: T } = await load("test/helpers/coastal-native-avatar.mjs");
const { createLiftRig, fitLizardCuffs } = await load("assets/js/home-scene/lift-rig.mjs");
const { createCardioStations } = await load("assets/js/home-scene/gym-cardio.mjs");
const { ORBIT_DIRECTION, portraitFov } = await load("assets/js/home-scene/camera.mjs");
const { avatars, activities } = JSON.parse(readFileSync(new URL("assets/models/home/manifest.json", repo)));
const parent = (await loadNativeModel("room-gym.glb")).scene;
const rig = createCardioStations(parent);
const v = activities.rowing.view;
const origin = new T.Vector3(...v.target).addScaledVector(new T.Vector3(...ORBIT_DIRECTION(v.yaw, v.pitch)), v.radius);
const aspect = 0.39,
  p = new T.Vector3(),
  c = new T.Vector3();
const sets = [v.target, [10.06, 0.86, 3.34], [10.19, 0.84, 3.74], [10.22, 0.85, 3.82], [10.24, 0.85, 3.89]].map((target, j) => {
  const camera = new T.PerspectiveCamera(portraitFov(v.fov, aspect, j < 2 ? {} : { minAspect: 0.76, max: 96 }), aspect, 0.01, 100);
  camera.position.copy(origin);
  camera.lookAt(...target);
  camera.updateMatrixWorld();
  return camera;
});
console.log("figure,trial,minX,maxX,minY,maxY");
for (const { id } of avatars) {
  const actor = (await loadNativeAvatar(id)).scene;
  parent.add(actor);
  fitLizardCuffs(actor, id);
  const body = createLiftRig(actor, id);
  const boxes = sets.map(() => new T.Box3());
  for (const t of [0, 0.2375, 0.475, 0.7125, 0.95, 1.7]) {
    body.release();
    const pose = rig.update("rowing", t, 1 / 48, { moving: true, reduced: false, avatar: id });
    actor.position.copy(pose.origin);
    actor.rotation.y = pose.facing;
    actor.updateMatrixWorld(true);
    body.applyStation(pose);
    parent.updateMatrixWorld(true);
    actor.traverse((mesh) => {
      if (!mesh.isSkinnedMesh) return;
      for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
        mesh.getVertexPosition(i, p);
        p.applyMatrix4(mesh.matrixWorld);
        for (let j = 0; j < sets.length; j++) boxes[j].expandByPoint(c.copy(p).project(sets[j]));
      }
    });
  }
  const framed = boxes[2];
  assert.ok(framed.min.x > -0.94 && framed.max.x < 0.94 && framed.max.y < 0.94 && framed.min.y > -0.94 && framed.max.z < 1, id + " clipped");
  assert.ok(boxes[0].max.x > 1, id + " baseline no longer reproduced");
  for (const [j, b] of boxes.entries()) console.log([id, j, ...[b.min.x, b.max.x, b.min.y, b.max.y].map((n) => n.toFixed(4))].join(","));
  parent.remove(actor);
}
