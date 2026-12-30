import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
const { loadNativeAvatar, THREE: T } = await import(pathToFileURL("test/helpers/coastal-native-avatar.mjs"));
const { createLiftRig, fitLizardCuffs } = await import(pathToFileURL("assets/js/home-scene/lift-rig.mjs"));
const out = process.argv[2];
if (!out) throw new Error("Pass a separate output directory.");
const { scene: actor, animations } = await loadNativeAvatar("lizard");
const fitted = fitLizardCuffs(actor, "lizard");
if (!fitted) throw new Error("No cuff correction");
const rig = createLiftRig(actor, "lizard"),
  mixer = new T.AnimationMixer(actor);
new T.Group().add(actor);
mixer.clipAction(animations.find((c) => c.name === "idle")).play();
actor.position.fromArray([10.3, 0, 8]);
actor.rotation.y = Math.PI;
const ctx = { bar: [10.3, 2.15, 7.8], grip: 0.3 };
function pose(phase) {
  rig.release();
  mixer.setTime(phase * 2.8);
  actor.updateMatrixWorld(true);
  rig.apply("pullup", phase, ctx, 1);
  actor.updateMatrixWorld(true);
  actor.traverse((m) => {
    if (m.isSkinnedMesh) m.skeleton.update();
  });
}
let shirt, body;
actor.traverse((m) => {
  if (!m.isSkinnedMesh) return;
  if (m.material.name === "Sirui shirt") shirt = m;
  if (m.material.name === "skin" && (!body || m.geometry.attributes.position.count > body.geometry.attributes.position.count)) body = m;
});
function filter(m, side) {
  const { position: p, skinWeight: w, skinIndex: idx } = m.geometry.attributes;
  const labels = Array.from({ length: p.count }, (_, i) => {
    let k = 0;
    for (let j = 1; j < 4; j++) if (w.getComponent(i, j) > w.getComponent(i, k)) k = j;
    return m.skeleton.bones[idx.getComponent(i, k)].name;
  });
  const keep = new Set(["Arm" + side, "Forearm" + side]);
  const indices = m.geometry.index.array,
    selected = [];
  for (let i = 0; i < indices.length; i += 3) {
    const f = [indices[i], indices[i + 1], indices[i + 2]];
    if (f.every((id) => keep.has(labels[id]))) selected.push(f);
  }
  const ids = Array.from(new Set(selected.flat())),
    map = new Map(ids.map((v, i) => [v, i]));
  const faces = selected.map((f) => f.map((j) => map.get(j)));
  const rest = ids.map((i) => new T.Vector3().fromBufferAttribute(p, i).toArray());
  return { ids, rest, faces, labels: ids.map((i) => labels[i]) };
}
const S = filter(shirt, "L"),
  B = filter(body, "L");
function vertices(m, data) {
  const out = new Float32Array(data.ids.length * 3);
  const point = new T.Vector3();
  data.ids.forEach((id, i) =>
    m
      .getVertexPosition(id, point)
      .applyMatrix4(m.matrixWorld)
      .sub(actor.position)
      .toArray(out, 3 * i)
  );
  return out;
}
const start = 0.335,
  duration = 0.3;
console.log("fit", fitted, "shirt n", S.ids.length, S.faces.length, "body n", B.ids.length, B.faces.length);
fs.writeFileSync(join(out, "mesh.json"), JSON.stringify({ S, B, fitted, start, duration }));
const cloth = [],
  skin = [];
for (let j = 0; j <= 90; j++) {
  const phase = start + (j / 90) * (duration / 2.8);
  pose(phase);
  cloth.push(Buffer.from(vertices(shirt, S).buffer));
  skin.push(Buffer.from(vertices(body, B).buffer));
}
fs.writeFileSync(join(out, "cloth.bin"), Buffer.concat(cloth));
fs.writeFileSync(join(out, "skin.bin"), Buffer.concat(skin));
