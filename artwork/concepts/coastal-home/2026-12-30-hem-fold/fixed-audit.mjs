import { loadNativeModel, loadNativeAvatar, repo, THREE as T } from "../../../../test/helpers/coastal-native-avatar.mjs";
import { createLiftRig, fitLizardCuffs } from "../../../../assets/js/home-scene/lift-rig.mjs";
import { createCardioStations } from "../../../../assets/js/home-scene/gym-cardio.mjs";
import { readFileSync, writeFileSync } from "node:fs";
const config = JSON.parse(readFileSync(new URL("assets/models/home/manifest.json", repo)));
const root = (await loadNativeModel("room-gym.glb")).scene;
const stations = createCardioStations(root);
const v = new T.Vector3();
const xyz = (p) =>
  p
    .toArray()
    .map((x) => +x.toFixed(4))
    .join(",");
async function avatar(id, makeRig = createLiftRig) {
  const actor = (await loadNativeAvatar(id)).scene;
  root.add(actor);
  fitLizardCuffs(actor, id);
  const rig = makeRig(actor, id);
  const meshes = [];
  actor.traverse((o) => {
    if (o.isSkinnedMesh) meshes.push(o);
  });
  function pose(t, activity = "rowing", moving = true) {
    rig.release();
    let p = stations.update(activity, t, 1 / 48, { moving, reduced: !moving, avatar: id });
    actor.position.copy(p.origin);
    actor.rotation.y = p.facing;
    actor.updateMatrixWorld(true);
    const contacts = rig.applyStation(p);
    root.updateMatrixWorld(true);
    return p;
  }
  return { actor, rig, meshes, pose };
}
import { createLiftRig as newRig } from "./candidate.mjs";
import { tailVertexIndices } from "../../../../test/helpers/coastal-tail-contact.mjs";
function shell(mesh, filter) {
  const { position: p, skinIndex: i, skinWeight: w } = mesh.geometry.attributes;
  const index = mesh.geometry.index;
  const selected = Array.from({ length: p.count }, (_, k) => filter(k, p, i, w));
  const used = new Map();
  const at = (k) => {
    if (!used.has(k)) used.set(k, new T.Vector3());
    return used.get(k);
  };
  const tris = [];
  for (let j = 0; j < index.count; j += 3) {
    let ids = [0, 1, 2].map((k) => index.getX(j + k));
    if (!ids.some((k) => selected[k])) continue;
    const points = ids.map(at);
    tris.push({ tri: points, box: new T.Box3() });
  }
  return (hip, local) => {
    const mat = new T.Matrix4().multiplyMatrices(local, mesh.matrixWorld);
    for (const [k, p] of used) mesh.getVertexPosition(k, p).applyMatrix4(mat).sub(hip);
    for (const t of tris) t.box.setFromPoints(t.tri);
    return tris;
  };
}
const ray = new T.Ray(),
  hit = new T.Vector3();
const firstHit = new T.Vector3();
function crossingLength(a, b) {
  let found = false,
    lengthSq = 0;
  for (let side = 0; side < 2; side++) {
    const edges = side ? a : b,
      face = side ? b : a;
    for (let j = 0; j < 3; j++) {
      ray.origin.copy(edges[j]);
      ray.direction.subVectors(edges[(j + 1) % 3], edges[j]);
      if (ray.intersectTriangle(...face, false, hit) && hit.distanceToSquared(ray.origin) <= ray.direction.lengthSq()) {
        if (found) lengthSq = Math.max(lengthSq, hit.distanceToSquared(firstHit));
        else {
          firstHit.copy(hit);
          found = true;
        }
      }
    }
  }
  return found ? 1000 * Math.sqrt(lengthSq) : -1;
}
function pair(shell, other) {
  const bins = new Map();
  function visit({ box: { min, max } }, f) {
    for (let i = Math.floor(min.x * 42); i <= Math.floor(max.x * 42); i++)
      for (let j = Math.floor(min.y * 42); j <= Math.floor(max.y * 42); j++)
        for (let k = Math.floor(min.z * 42); k <= Math.floor(max.z * 42); k++) f((i * 256 + j) * 256 + k);
  }
  let rear = 0,
    front = 0,
    nRear = 0,
    nFront = 0;
  for (const q of shell) {
    q.checked = null;
    visit(q, (k) => {
      const b = bins.get(k);
      if (!b) bins.set(k, [q]);
      else b.push(q);
    });
  }
  for (const t of other)
    visit(t, (k) => {
      const b = bins.get(k);
      if (!b) return;
      for (const q of b) {
        if (q.checked === t) continue;
        q.checked = t;
        if (!t.box.intersectsBox(q.box)) continue;
        const mm = crossingLength(q.tri, t.tri);
        if (mm < 0) continue;
        if (firstHit.z < 0) {
          rear += mm;
          nRear++;
        } else {
          front += mm;
          nFront++;
        }
      }
    });
  return [nRear, nFront, rear, front];
}
function checks(actor, meshes) {
  const shirt = meshes.find((m) => m.material.name === "Sirui shirt"),
    pants = meshes.find((m) => m.material.name.match(/shorts|trousers/)),
    tail = meshes.find((m) => tailVertexIndices(m).length);
  const tshirt = shell(shirt, (k, p, i) => p.getY(k) <= 1.1 && shirt.skeleton.bones[i.getX(k)].name === "Spine");
  const waist = shell(pants, (k, p, i) => p.getY(k) > 0.81 && pants.skeleton.bones[i.getX(k)].name === "Hips");
  const legs = shell(pants, () => true);
  const ids = tail ? new Set(tailVertexIndices(tail)) : null,
    skin = tail ? shell(tail, (k) => ids.has(k)) : null;
  return () => {
    const local = actor.matrixWorld.clone().invert();
    const hip = actor.getObjectByName("Hips").getWorldPosition(new T.Vector3()).applyMatrix4(local);
    const t = tshirt(hip, local);
    return [...pair(t, waist(hip, local)), ...pair(t, legs(hip, local)), ...(skin ? pair(t, skin(hip, local)) : [0, 0, 0, 0])];
  };
}
const rows = ["avatar,fit,waistPairs,pantsRear,pantsFront,tailPairs,pantsLengthMm"];
for (let { id } of config.avatars) {
  for (let [label, make] of [
    ["base", createLiftRig],
    ["raised", newRig],
  ]) {
    const { actor, meshes, pose } = await avatar(id, make);
    const measure = checks(actor, meshes);
    let all = [];
    for (let k = 0; k <= 120; k++) {
      pose(k / 48);
      const [wr, wf, , , pr, pf, lr, lf, tr, tf] = measure();
      all.push([wr + wf, pr, pf, tr + tf, lr + lf]);
    }
    let result = all[0].map((_, k) => +(all.reduce((s, x) => s + x[k], 0) / all.length).toFixed(3));
    const line = [id, label, ...result].join(",");
    rows.push(line);
    console.log(line);

    actor.removeFromParent();
  }
}

const actual = rows.join("\n");
if (process.argv[2]) writeFileSync(process.argv[2], actual + "\n");
else if (
  readFileSync(new URL("../2026-12-30-rowing-finish/contacts.csv", import.meta.url), "utf8")
    .trim()
    .replaceAll("\r", "") !== actual
)
  throw Error("Changed fit or pose");
