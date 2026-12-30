import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
const [repo, edge, dir] = process.argv.slice(2);
const p = path.join(edge, "trial/measurement/captures");
const f = JSON.parse(fs.readFileSync(path.join(p, "frames.json"))).data[0];
const source = (n) => pathToFileURL(path.resolve(repo, n));
const { THREE, loadNativeModel } = await import(source("test/helpers/coastal-native-avatar.mjs"));
const { createWildlife } = await import(source("assets/js/home-scene/wildlife.mjs"));
const scene = new THREE.Group(),
  cfg = JSON.parse(fs.readFileSync(source("assets/models/home/manifest.json")));
const wildlife = createWildlife(scene, cfg, {
  deferModels: true,
  createModelLoader: () => ({ loader: { loadAsync: (url) => loadNativeModel(new URL(url).pathname.split("/").at(-1)) }, decoder: { dispose() {} } }),
  loadPerchSupport: async () => JSON.parse(fs.readFileSync(source("assets/models/home/wildlife-perch-support.json"))),
});
await wildlife.load();
assert(wildlife.ready);
const candidates = [];
scene.traverse((o) => {
  if (o.isSkinnedMesh) candidates.push(o);
});
const draws = f.draws
  .filter((d) => d.skin)
  .map((d) => ({ ...d, xyz: new Float32Array(Uint8Array.from(fs.readFileSync(path.join(p, "0-xyz" + d.id + ".bin"))).buffer) }));
const emitter = f.draws.find((d) => d.lamp);
assert.deepEqual(f.surface.values.modelMatrix, new THREE.Matrix4().elements);
const view = new THREE.Matrix4().fromArray(emitter.view);
const max = (a) => a.reduce((m, x) => Math.max(Math.abs(x), m), 0);
const vec = new THREE.Vector3();
function delta(d, o) {
  const mv = view.clone().multiply(o.matrixWorld);
  return max(mv.elements.map((x, i) => x - d.view[i]));
}
function bake(o) {
  const pose = new Float32Array(o.geometry.attributes.position.count * 3);
  for (let i = 0; i < pose.length; i += 3) o.getVertexPosition(i / 3, vec).toArray(pose, i);
  return pose;
}

wildlife.update(f.seconds, "afternoon", { force: true });
scene.updateMatrixWorld(true);
const skeletons = {},
  stats = [];
const bytes = (x) => Buffer.from(x.buffer, x.byteOffset, x.byteLength);
const sha = (x) => createHash("sha256").update(x).digest("hex");
const sources = Object.fromEntries(
  ["WesternGull.glb", "BrownPelican.glb", "manifest.json", "wildlife-perch-support.json"].map((name) => [
    name,
    sha(fs.readFileSync(source("assets/models/home/" + name))),
  ])
);
for (const name of ["wildlife.mjs", "wildlife-neighbor-motion.mjs", "wildlife-seabird-motion.mjs", "wildlife-perch-contact.mjs"])
  sources[name] = sha(fs.readFileSync(source("assets/js/home-scene/" + name)));
fs.mkdirSync(dir, { recursive: true });
for (const d of draws) {
  const o = candidates.filter((o) => o.name === d.object).sort((a, b) => delta(d, a) - delta(d, b))[0];
  const original = delta(d, o);
  assert(original < 0.001);
  // Scene time plus the actual camera-relative object transform restores wind-driven root motion.
  const target = view.clone().invert().multiply(new THREE.Matrix4().fromArray(d.view));
  let group = o;
  while (group.parent.parent !== scene) group = group.parent;
  if (original > 1e-10) {
    const relative = group.matrixWorld.clone().invert().multiply(o.matrixWorld);
    group.matrixAutoUpdate = false;
    group.matrix.copy(target).multiply(relative.invert());
    scene.updateMatrixWorld(true);
  }
  assert(delta(d, o) < 1e-10);
  o.skeleton.update();
  const a = bake(o),
    err = a.map((v, i) => v - d.xyz[i]);
  const xyz = fs.readFileSync(path.join(p, "0-xyz" + d.id + ".bin"));
  const index = fs.readFileSync(path.join(p, "0-idx" + d.id + ".bin"));
  const idx = Uint32Array.from(o.geometry.index.array);
  assert(bytes(idx).equals(index));
  assert.equal(a.length, d.xyz.length);
  const statsRow = {
    source: sha(xyz),
    rebuilt: sha(bytes(a)),
    indices: sha(index),
    id: d.id,
    mesh: d.object,
    original,
    final: delta(d, o),
    different: err.filter((v) => v !== 0).length,
    max: max(err),
    n: err.length,
  };
  console.log(statsRow);
  stats.push(statsRow);
  const { position, skinWeight, skinIndex } = o.geometry.attributes;

  const packed = new Float32Array(12 * position.count);
  for (let k = 0; k < position.count; k++)
    for (const [a, b] of [
      [position, 0],
      [skinIndex, 4],
      [skinWeight, 8],
    ]) {
      packed.set([a.getX(k), a.getY(k), a.getZ(k), a.itemSize === 4 ? a.getW(k) : 1], 12 * k + b);
    }
  const bind = o.bindMatrix.elements,
    inv = o.bindMatrixInverse.elements;
  const matrices = new Float32Array([...bind, ...inv, ...o.skeleton.boneMatrices]);
  skeletons[d.id] = { matrices: bytes(matrices).toString("base64"), attributes: bytes(packed).toString("base64"), verts: position.count };
}
fs.writeFileSync(path.join(dir, "rig.json"), JSON.stringify(skeletons));
fs.writeFileSync(path.join(dir, "pose.json"), JSON.stringify({ sources, stats }, null, 2) + "\n");
wildlife.dispose();
