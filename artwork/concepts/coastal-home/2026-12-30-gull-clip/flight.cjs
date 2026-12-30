// Check how the same vertices move with the site's wildlife clock.
// No reference image or per-vertex adjustment. Preserve both arithmetic orders.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const { createHash } = require("node:crypto");
const { chromium } = require("playwright");
const { stageInputs, run } = require("./clip.cjs");
const [repo, root] = process.argv.slice(2);
const folder = (part) => path.resolve(root, "2026-12-30-shelf-" + part);
const p = folder("wide/capture/trial/measurement/captures");
const input = stageInputs(p, folder("clip"), folder("gull"));
const file = (name) => pathToFileURL(path.resolve(repo, name));
const json = (name) => JSON.parse(fs.readFileSync(file(name)));
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const frame = JSON.parse(fs.readFileSync(path.join(p, "frames.json"))).data[0];
const draw = frame.draws.find((d) => d.id === 166);
function corrected(source) {
  const a = "local+=palette(mat+8u+4u*joint.x)*vertex*weight.x;\n local+=palette(mat+8u+4u*joint.y)*vertex*weight.y;";
  assert(source.includes(a));
  return source.replace(a, "local=fma(palette(mat+8u+4u*joint.x)*vertex,vec4f(weight.x),palette(mat+8u+4u*joint.y)*vertex*weight.y);");
}
function compare(data, n) {
  const floats = (key) => new Float32Array(Uint8Array.from(Buffer.from(data[key], "base64")).buffer);
  const gl = floats("shortGL"),
    full = floats("stagesGL"),
    gpu = floats("clip");
  assert.equal(gl.length, n * 4);
  let different = 0,
    peak = 0;
  for (let i = 0; i < n; i++) {
    let delta = 0;
    for (let j = 0; j < 4; j++) {
      const k = 4 * i + j;
      assert.equal(gl[k], full[i * 20 + 16 + j]);
      delta = Math.max(delta, Math.abs(gl[k] - gpu[k]));
    }
    assert(Number.isFinite(delta));
    different += Number(delta > 0);
    peak = Math.max(peak, delta);
  }
  return { different, peak };
}
async function main() {
  const { THREE, loadNativeModel } = await import(file("test/helpers/coastal-native-avatar.mjs"));
  const { createWildlife } = await import(file("assets/js/home-scene/wildlife.mjs"));
  const scene = new THREE.Group();
  const wildlife = createWildlife(scene, json("assets/models/home/manifest.json"), {
    deferModels: true,
    createModelLoader: () => ({ loader: { loadAsync: (u) => loadNativeModel(new URL(u).pathname.split("/").at(-1)) }, decoder: { dispose() {} } }),
    loadPerchSupport: async () => json("assets/models/home/wildlife-perch-support.json"),
  });
  await wildlife.load();
  assert(wildlife.ready);
  const view = new THREE.Matrix4().fromArray(frame.draws.find((d) => d.lamp).view);
  const candidates = [];
  scene.traverse((o) => {
    if (o.isSkinnedMesh && o.name === draw.object) candidates.push(o);
  });
  const mv = (o) => view.clone().multiply(o.matrixWorld);
  const error = (o) => Math.max(...mv(o).elements.map((x, i) => Math.abs(x - draw.view[i])));
  const update = (time) => {
    wildlife.update(time, "afternoon", { force: true });
    scene.updateMatrixWorld(true);
  };
  update(frame.seconds);
  const o = candidates.sort((a, b) => error(a) - error(b))[0];
  assert(error(o) < 0.001);
  const { position, skinIndex, skinWeight } = o.geometry.attributes;
  const packed = new Float32Array(12 * position.count);
  for (let i = 0; i < position.count; i++)
    for (const [a, j] of [
      [position, 0],
      [skinIndex, 4],
      [skinWeight, 8],
    ]) {
      packed.set([a.getX(i), a.getY(i), a.getZ(i), a.itemSize === 4 ? a.getW(i) : 1], i * 12 + j);
    }
  assert(Buffer.from(packed.buffer).equals(Buffer.from(input.rig.attributes, "base64")));
  const b = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  const rows = [];
  try {
    const page = await b.newPage();
    await page.route("**/*", (r) => r.fulfill({ body: "", contentType: "text/html" }));
    await page.goto("https://localhost/");
    for (let i = 0; i < 12; i++) {
      const time = frame.seconds + i / (process.argv.includes("--spaced") ? 8 : 24);
      if (i) update(time);
      o.skeleton.update();
      const matrices = Buffer.from(new Float32Array([...o.bindMatrix.elements, ...o.bindMatrixInverse.elements, ...o.skeleton.boneMatrices]).buffer);
      const args = { ...input, rig: { ...input.rig, matrices: matrices.toString("base64") }, mv: mv(o).elements };
      const before = await page.evaluate(run, args);
      const after = await page.evaluate(run, { ...args, wg: corrected(input.wg) });
      assert.equal(before.shortGL, after.shortGL);
      rows.push({
        time,
        palette: sha(matrices),
        clip: sha(Buffer.from(before.shortGL, "base64")),
        original: compare(before, position.count),
        corrected: compare(after, position.count),
      });
    }
  } finally {
    await b.close();
    wildlife.dispose();
  }

  const report = { vertices: position.count, mesh: draw.object, rows };
  console.log(JSON.stringify(report, null, 2));
  const expected = process.argv.includes("--spaced") ? "spaced.json" : "flight.json";
  if (process.argv.includes("--check")) assert.deepEqual(report, JSON.parse(fs.readFileSync(path.join(__dirname, expected))));
  assert.equal(new Set(rows.map((r) => r.palette)).size, rows.length, "Repeated joint palette");
  assert.equal(new Set(rows.map((r) => r.clip)).size, rows.length);
  if (rows.some((r) => r.corrected.different)) throw Error("Clip coordinates differ in motion");
}
main().catch((e) => {
  console.error(e.message.slice(0, 450));
  process.exitCode = 1;
});
