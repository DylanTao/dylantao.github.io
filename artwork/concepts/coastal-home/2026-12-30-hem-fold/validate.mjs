import { loadNativeModel, loadNativeAvatar, repo, THREE as T } from "../../../../test/helpers/coastal-native-avatar.mjs";
import { createLiftRig, fitLizardCuffs } from "./candidate.mjs";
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
async function avatar(id) {
  const actor = (await loadNativeAvatar(id)).scene;
  root.add(actor);
  fitLizardCuffs(actor, id);
  const rig = createLiftRig(actor, id);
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
function layer(mesh, upper) {
  const {
    index,
    attributes: { position, skinIndex, skinWeight },
  } = mesh.geometry;
  const hips = mesh.skeleton.bones.findIndex((b) => b.name === "Hips");
  const spine = mesh.skeleton.bones.findIndex((b) => b.name === "Spine");
  const selected = (i) => (upper ? position.getY(i) < 1.0 && skinIndex.getX(i) === spine : position.getY(i) > 0.79 && skinIndex.getX(i) === hips);
  const used = new Map(),
    edges = [];
  const point = (i) => {
    if (!used.has(i)) used.set(i, new T.Vector3());
    return used.get(i);
  };
  const seen = new Set();
  for (let i = 0; i < index.count; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = index.getX(i + j),
        b = index.getX(i + ((j + 1) % 3));
      if (!selected(a) || !selected(b)) continue;
      const key = Math.min(a, b) * position.count + Math.max(a, b);
      if (seen.has(key)) continue;
      seen.add(key);
      edges.push([point(a), point(b)]);
    }
  }
  return (hip, local, sign) => {
    const mat = new T.Matrix4().multiplyMatrices(local, mesh.matrixWorld);
    for (const [i, p] of used) mesh.getVertexPosition(i, p).applyMatrix4(mat).sub(hip);
    const height = new Float64Array(33).fill(upper ? Infinity : -Infinity);
    for (let [a, b] of edges) {
      if (a.z * sign < 0.02 && b.z * sign < 0.02) continue;
      if (a.x > b.x) [a, b] = [b, a];
      for (let k = Math.max(-16, Math.ceil(100 * a.x)); k <= Math.min(16, Math.floor(100 * b.x)); k++) {
        const u = b.x === a.x ? 0 : (k / 100 - a.x) / (b.x - a.x);
        if ((a.z + (b.z - a.z) * u) * sign < 0.02) continue;
        const y = a.y + (b.y - a.y) * u;
        height[k + 16] = (upper ? Math.min : Math.max)(height[k + 16], y);
      }
    }
    return height;
  };
}
function seam(actor, meshes) {
  const shirt = layer(
    meshes.find((m) => m.material.name === "Sirui shirt"),
    true
  );
  const pants = layer(
    meshes.find((m) => /charcoal shorts|olive trousers/.test(m.material.name)),
    false
  );
  const pelvis = actor.getObjectByName("Hips");
  return (sign) => {
    const local = actor.matrixWorld.clone().invert();
    const hip = pelvis.getWorldPosition(new T.Vector3()).applyMatrix4(local);
    const above = shirt(hip, local, sign),
      below = pants(hip, local, sign);
    const gap = above.map((y, i) => (y - below[i]) * 1000);

    return gap;
  };
}
const lines = ["avatar,stretch,minEdgeRatio,backMinMm,backMaxMm,frontMinMm,frontMaxMm,frontMinExtendedMm,normalError"];
for (let { id } of config.avatars) {
  const { actor, meshes, pose } = await avatar(id);
  const mesh = meshes.find((m) => m.material.name === "Sirui shirt");
  const { position: src } = mesh.geometry.attributes;
  const probe = seam(actor, meshes);
  pose(0);
  const { position: ptr, normal: n } = mesh.geometry.attributes,
    idx = mesh.geometry.index;
  let high = 0,
    low = Infinity,
    err = 0;
  const t = new T.Vector3(),
    u = new T.Vector3(),
    d = (p, i, j) => t.fromBufferAttribute(p, i).distanceToSquared(u.fromBufferAttribute(p, j));
  for (let i = 0; i < idx.count; i += 3)
    for (let j = 0; j < 3; j++) {
      const a = idx.getX(i + j),
        b = idx.getX(i + ((j + 1) % 3)),
        distance = d(src, a, b);
      if (distance < 1e-11) continue;
      const r = Math.sqrt(d(ptr, a, b) / distance);
      high = Math.max(high, r);
      low = Math.min(low, r);
      err = Math.max(err, Math.abs(t.fromBufferAttribute(n, a).length() - 1));
    }
  const front = [],
    back = [],
    outer = [];
  for (let k = 0; k <= 120; k++) {
    pose(k / 48);
    const f = probe(1),
      b = probe(-1);
    front.push(...f.slice(8, 25));
    back.push(...b.slice(8, 25));
    outer.push(...f);
  }
  const line = [
    id,
    high.toFixed(4),
    low.toFixed(4),
    (-Math.max(...back)).toFixed(3),
    (-Math.min(...back)).toFixed(3),
    (-Math.max(...front)).toFixed(3),
    (-Math.min(...front)).toFixed(3),
    (-Math.max(...outer)).toFixed(3),
    err.toFixed(7),
  ].join(",");
  console.log(line);
  lines.push(line);
  actor.removeFromParent();
}
const actual = lines.join("\n");
if (process.argv[2]) writeFileSync(process.argv[2], actual + "\n");
else if (
  readFileSync(new URL("../2026-12-30-rowing-finish/stretch.csv", import.meta.url), "utf8")
    .trim()
    .replaceAll("\r", "") !== actual
)
  throw Error("Changed fit or pose");
