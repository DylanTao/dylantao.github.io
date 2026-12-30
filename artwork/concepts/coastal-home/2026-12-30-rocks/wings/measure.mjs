// node measure.mjs REPO ORIGINAL.glb CANDIDATE.glb [output.json]
// Decode the delivered skin, then check both ends of each inner wing against
// the adjacent surfaces over a selection of extremes from the four birds.
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const repo = pathToFileURL(resolve(process.argv[2] || ".") + "/");
const { loadNativeModel, THREE } = await import(new URL("test/helpers/coastal-native-avatar.mjs", repo));
const { cormorantMotion } = await import(new URL("assets/js/home-scene/wildlife-seabird-motion.mjs", repo));

const V = THREE.Vector3;
const vec = (a, i) => new V().fromBufferAttribute(a, i);
const mm = (x) => +(1000 * x).toFixed(3);

const leftRight = ["L", "R"];
function components(geom) {
  const { position } = geom.attributes;
  const tree = Array.from({ length: position.count }, (_, i) => i);
  function join(a, b) {
    tree[root(a)] = root(b);
  }
  function root(i) {
    return tree[i] === i ? i : (tree[i] = root(tree[i]));
  }
  for (let [k, v] of geom.index.array.entries()) if (k % 3) join(v, geom.index.array[k - 1]);
  const groups = Map.groupBy(
    Array.from({ length: position.count }, (_, i) => i),
    root
  );
  return [...groups.values()].sort((a, b) => b.length - a.length);
}
async function load(file) {
  const m = await loadNativeModel(file, import.meta.url);
  const model = m.scene;
  model.updateMatrixWorld(true);
  let coat;
  model.traverse((o) => {
    if (o.isSkinnedMesh && (!coat || o.geometry.attributes.position.count > coat.geometry.attributes.position.count)) coat = o;
  });
  const geom = coat.geometry;
  const { position, skinWeight, skinIndex } = geom.attributes;
  const pt = (i) => vec(position, i);
  const bone = (k) => coat.skeleton.bones[k].name;
  const names = Object.fromEntries(coat.skeleton.bones.map((b) => [b.name, b]));
  const labels = (i) => [0, 1, 2, 3].filter((k) => skinWeight.getComponent(i, k) > 0).map((k) => bone(skinIndex.getComponent(i, k)));
  const groups = components(geom);
  const body = groups[0],
    wings = leftRight.map((side) => groups.find((indices) => indices.some((i) => labels(i).includes("Wing" + side))));
  const feet = leftRight.map((side) => groups.find((indices) => indices.some((i) => labels(i).includes("Foot" + side))));
  const roots = wings.map((group) => {
    let x = Math.min(...group.map((i) => Math.abs(pt(i).x)));
    return group.filter((i) => Math.abs(Math.abs(pt(i).x) - x) < 0.001);
  });
  const hands = leftRight.map((side) =>
    groups.find((indices) => indices.length === 48 && indices.every((i) => labels(i).includes("WingTip" + side)))
  );
  return { model, coat, geom, bones: names, pt, labels, groups, body, wings, roots, feet, hands, file };
}
const old = await load(pathToFileURL(resolve(process.argv[3])));
const next = await load(pathToFileURL(resolve(process.argv[4])));

// The same rotations and scales as poseCormorant in wildlife.mjs. Foot offsets stay zero for
// these isolated model-space checks, since the feet are independent siblings of BodyPose.
const turn = (bones, name, x = 0, y = 0, z = 0) => bones[name].rotation.set(x, y, z);
const size = (bones, name, x = 1, y = x, z = x) => bones[name].scale.set(x, y, z);
function act({ bones, model }, pose) {
  turn(bones, "BodyPose", pose.bodyPitch, 0, pose.shake);
  turn(bones, "NeckBase", -0.32 + pose.neckPitch, pose.headYaw * 0.25, 0);
  turn(bones, "NeckMid", 0.36 + pose.neckPitch * 0.5, pose.headYaw * 0.3, 0);
  turn(bones, "Head", 0.88 + pose.headPitch, pose.headYaw * 0.45, pose.preen * 0.2);
  turn(bones, "Jaw", pose.gape + pose.flutter);
  turn(bones, "Tail", 0.62, 0, 0);
  size(bones, "Tail", 1 + pose.tailFan, 1, 1);
  for (const label of ["L", "R"]) size(bones, `Eye${label}`, 1, 1 - pose.blink * 0.85, 1);
  const spread = pose.spread;
  for (const [label, side] of [
    ["L", -1],
    ["R", 1],
  ]) {
    const fold = 1 - spread;
    turn(bones, `Wing${label}`, -0.1 * spread, side * (fold * 1.45 + spread * 0.26), side * spread * (0.44 + pose.shrug + pose.fanBeat * 0.28));
    size(bones, `Wing${label}`, 1 - fold * 0.28, 1, 1 - fold * 0.34);
    turn(bones, `WingTip${label}`, 0, side * (fold * 0.15 + spread * 0.17), side * spread * (-0.62 + pose.fanBeat * 0.22));
    size(bones, `WingTip${label}`, 1 - fold * 0.32, 1, 1);
  }
  model.updateMatrixWorld(true);
}
function nonWing(bird) {
  const ids = bird.groups.filter((g) => !bird.wings.includes(g)).flat();
  return ids.map((i) => [...bird.labels(i), ...bird.pt(i).toArray().map(mm)]).sort();
}
function rest(bird) {
  return Object.fromEntries(
    Object.entries(bird.bones).map(([name, b]) => [
      name,
      {
        position: b.position.toArray().map(mm),
        rotation: b.quaternion.toArray(),
        parent: b.parent.name,
      },
    ])
  );
}
function triangles(bird, points, ids) {
  const isBody = new Set(ids);
  const index = bird.geom.index.array;
  const faces = [];
  for (let i = 0; i < index.length; i += 3)
    if (isBody.has(index[i])) {
      faces.push(new THREE.Triangle(points[index[i]], points[index[i + 1]], points[index[i + 2]]));
    }
  return faces;
}
function signedInset(p, triangles) {
  const dir = new V(0.93, 0.243, 0.512).normalize();
  const ray = new THREE.Ray(p, dir),
    scratch = new V();
  let hits = 0,
    nearest = Infinity;
  for (const tri of triangles) {
    if (ray.intersectTriangle(tri.a, tri.b, tri.c, false, scratch)) hits++;
    tri.closestPointToPoint(p, scratch);
    nearest = Math.min(nearest, scratch.distanceTo(p));
  }
  return (hits % 2 ? 1 : -1) * nearest;
}
function sample(bird, pose) {
  act(bird, pose);
  const points = Array.from({ length: bird.geom.attributes.position.count }, (_, i) => bird.coat.applyBoneTransform(i, bird.pt(i)));
  const tris = triangles(bird, points, bird.body),
    box = new THREE.Box3().setFromPoints(points);
  const inset = bird.roots.flatMap((ids) => ids.map((i) => signedInset(points[i], tris)));
  const joins = bird.wings.map((wing, k) => {
    const inner = triangles(bird, points, wing);
    const hand = triangles(bird, points, bird.hands[k]);
    return Math.max(...wing.map((i) => signedInset(points[i], hand)), ...bird.hands[k].map((i) => signedInset(points[i], inner)));
  });
  return {
    inset,
    joins,
    box,
    feet: bird.feet
      .flat()
      .map((i) => points[i].toArray().map(mm))
      .sort(),
  };
}
const allSamples = [];
for (let i = 0; i < 4; i++) {
  const times = new Map();
  for (let k = 0; k < 700; k++) {
    const time = k / 10,
      pose = cormorantMotion(time, i);
    const metrics = {
      open: pose.spread,
      fold: -pose.spread,
      high: pose.fanBeat,
      low: -pose.fanBeat,
      mid: -Math.abs(pose.spread - 0.5),
      preen: pose.preen,
      shake: Math.abs(pose.shake),
    };
    for (const [label, v] of Object.entries(metrics)) if (!times.has(label) || times.get(label).v < v) times.set(label, { i, label, time, v, pose });
  }
  allSamples.push(...times.values());
}
assert.deepEqual(rest(old), rest(next));
assert.equal(old.roots.flat().length, 24);
assert.equal(next.roots.flat().length, 24);
const oldNonWing = nonWing(old),
  newNonWing = nonWing(next);
const diff = oldNonWing.filter((row, k) => String(row) !== String(newNonWing[k]));
const details = [];
let maxExtent = 0;
for (const { i, label, time, pose } of allSamples) {
  const a = sample(old, pose),
    b = sample(next, pose);
  assert.deepEqual(a.feet, b.feet);
  const boxDiff = Math.max(...["min", "max"].flatMap((edge) => a.box[edge].toArray().map((k, j) => Math.abs(k - b.box[edge].getComponent(j)))));
  maxExtent = Math.max(maxExtent, boxDiff);
  details.push({
    i,
    label,
    time,
    state: pose.state,
    exposedBefore: a.inset.filter((x) => x <= 0).length,
    exposedAfter: b.inset.filter((x) => x <= 0).length,
    minBeforeMm: mm(Math.min(...a.inset)),
    minAfterMm: mm(Math.min(...b.inset)),
    extentChangeMm: mm(boxDiff),
    handOverlapMm: mm(Math.min(...b.joins)),
  });
}
const result = {
  poses: allSamples.length,
  identicalBoneRest: true,
  nonWingVertices: oldNonWing.length,
  nonWingMismatches: diff.length,
  identicalFootVertices: true,
  maximumBoundsChangeMm: mm(maxExtent),
  exposedBefore: details.reduce((s, r) => s + r.exposedBefore, 0),
  exposedAfter: details.reduce((s, r) => s + r.exposedAfter, 0),
  total: details.length * 24,
  minAfterMm: Math.min(...details.map((r) => r.minAfterMm)),
  minimumHandOverlapMm: Math.min(...details.map((r) => r.handOverlapMm)),
};
console.log(result, diff.slice(0, 2));
console.table(details.slice(0, 7));
writeFileSync(process.argv[5] || "measurements.json", JSON.stringify({ result, details }, null, 2) + "\n");
assert.equal(result.exposedAfter, 0);

assert.equal(result.nonWingMismatches, 0);
assert.ok(result.minimumHandOverlapMm > 0);
