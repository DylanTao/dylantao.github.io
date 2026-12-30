// Assemble the three sandstone surfaces from the same sources as the walk.
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
const [repo, capture, out] = process.argv.slice(2);
const imp = (src) => import(pathToFileURL(resolve(repo, src)).href);
const { loadNativeModel } = await imp("test/helpers/coastal-native-avatar.mjs");
const { configureStaticTriangleIndices } = await imp("assets/js/home-scene/static-triangle-index.mjs");
const { joinBeachSand, joinShoreStones, seatTidePools, settleNorthCap, fitPoolRims } = await imp("assets/js/home-scene/north-cap.mjs");
const T = await imp("assets/js/three.module.min.js");
const json = (file) => JSON.parse(readFileSync(file, "utf8"));
const models = join(repo, "assets/models/home");
const dir = join(capture, "trial/measurement/captures");
const f = json(join(dir, "frames.json")).data[0];
const groups = json(join(out, "assets.json"));
const { scene } = await loadNativeModel("coast.glb");
settleNorthCap(scene);
joinShoreStones(scene);
joinBeachSand(scene);
seatTidePools(scene);
fitPoolRims(scene, json(join(models, "manifest.json")).terrain.tidePools);
const bytes = (x) => Buffer.from(x.buffer, x.byteOffset, x.byteLength);
const sha = (x) => createHash("sha256").update(x).digest("hex");
const triplets = (a) => Array.from({ length: a.length / 3 }, (_, i) => Array.from(a.subarray(3 * i, 3 * i + 3)));
const round = (m) => Array.from(new Float32Array(m.elements));
for (const [group, kind, name] of [
  ["foundation", 8, "golden coastal sandstone"],
  ["bluff", 9, "La Jolla bluff sandstone"],
]) {
  const candidates = [];
  scene.traverse((o) => {
    if (o.material?.name === name) candidates.push(o);
  });
  assert.equal(candidates.length, 1);
  const [m] = candidates;
  configureStaticTriangleIndices(m, "realistic", { indexIndependentShaders: true });
  const draws = f.draws.filter((x) => x.object === m.name && x.name === name);
  assert.equal(draws.length, 1);
  const draw = draws[0];
  assert.equal(draw.count, m.geometry.index.count);
  const a = m.geometry.attributes;
  const xyz = bytes(a.position.array),
    idx = bytes(Uint32Array.from(m.geometry.index.array));
  for (const [key, v] of Object.entries({ xyz, idx })) assert(v.equals(readFileSync(join(dir, "0-" + key + draw.id + ".bin"))), name);
  const view = new T.Matrix4().fromArray(draw.view);
  const model = new T.Matrix4().fromArray(f.matrix).invert().multiply(view);
  const values = {
    modelMatrix: round(model),
    normalMatrix: round(new T.Matrix3().getNormalMatrix(view)),
    diffuse: m.material.color.toArray(),
    roughness: 0.89,
    metalness: m.material.metalness,
    envMapIntensity: f.wood.values.envMapIntensity,
  };
  const attrs = { normal: triplets(a.normal.array), color: triplets(a.color.array) };
  const proof = {
    file: "coast.glb",
    hash: sha(readFileSync(join(models, "coast.glb"))),
    group,
    name: draw.object,
    kind,
    id: draw.id,
    xyz: sha(xyz),
    idx: sha(idx),
    normal: sha(bytes(a.normal.array)),
    color: sha(bytes(a.color.array)),
  };
  groups[group] = { values, attrs, proof };
  console.log(group, draw.id, values.diffuse);
}
writeFileSync(join(out, "assets.json"), JSON.stringify(groups));
writeFileSync(
  join(out, "sources.json"),
  JSON.stringify(
    Object.values(groups).map((x) => x.proof),
    null,
    2
  ) + "\n"
);
