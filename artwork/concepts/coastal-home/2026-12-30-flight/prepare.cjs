const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict"),
  crypto = require("node:crypto");
const arc = path.resolve("artwork/concepts/coastal-home/2026-12-30-coast-loop");
const read = (p) => fs.readFileSync(p, "utf8").replaceAll("\r\n", "\n");
const json = (dir, name) => JSON.parse(read(path.join(dir, name + ".json")));
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
const sun = require(arc + "/sun.cjs"),
  air = require(arc + "/loop-air.cjs"),
  opt = require("./flight-optics.cjs");
const { moveCamera, views } = require("./camera.cjs"),
  { constantWriter, orbitShader } = require("./block.cjs");
const rock = {};
const host = read(arc + "/rock.cjs")
  .replace("frames = j.frames;", "frames = [j.frames[0]];")
  .replace("assert.equal(frames.length, 4);", "assert.equal(frames.length, 1);");
assert(!host.includes("frames = j.frames;"));
new Function("module", "require", host + "\nObject.assign(module.exports,{material,lights});")(rock, require);
const r = rock.exports;
const { patchWell, checkWell } = require("./well.cjs");
const source = [
  sun.createSun.toString(),
  constantWriter.toString(),
  orbitShader(r.createRock.toString()),
  "const createPost=" + opt.flightPostSource(air.create) + ";",
  opt.createOptics.toString(),
  moveCamera.toString(),
].join("\n");
assert(source.includes("offset:i*768") && source.includes("update(camera)"));
async function prepare(stem, stone, dir, n) {
  const sky = stem + "-sun-sky/run6",
    probes = stem + "-sun-probes/generated",
    shade = stem + "-sun-source/" + (n === 2 ? "aligned" : "large");
  const initial = json(dir, "0-camera"),
    atlas = json(sky, "atlas");
  assert.equal(initial.maps.envMap.hash, atlas.reference);
  const base = stone + "/join" + n;
  const sunPass = sun.prepareSun(shade, [0]);
  const { config: main, blobs, frames, browser } = r.prepareRock(stone + "/light.cjs", base, sky, probes, shade, process.argv.includes("--layers"));
  const frame = frames[0],
    state = json(dir, "inputs");
  if (!process.argv.includes("--without-shaft")) main.shader = patchWell(main.shader, initial);
  assert.equal(state.browser, browser);
  assert.deepEqual(state.assets, json(base, "inputs").assets);
  assert.deepEqual(initial.view, frame.view);
  assert.deepEqual(initial.proj, frame.proj);
  for (const k of Object.keys(frame.maps)) assert.equal(frame.maps[k].hash, k === "envMap" ? atlas.atlas : initial.maps[k].hash);
  for (const [i, d] of initial.draws.entries()) {
    assert.equal(d.key, frame.draws[i].key);
    assert.deepEqual(d.model, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    const keys = main.poses[0][i];
    for (const [k, block] of [
      ["local", r.material(d)],
      ["lighting", r.lights(d.uniforms)],
    ])
      assert.equal(sha(blobs[keys[k]]), sha(new Float32Array(block)), k + " " + i);
  }
  main.sources = initial.worldLights;
  for (const mesh of main.meshes) {
    const id = mesh.attrs[3],
      { indexFormat, data } = sun.packIndices(blobs[id]);
    assert.equal(indexFormat, "uint16");
    blobs[id] = data;
    mesh.indexFormat = indexFormat;
  }
  const post = await air.prepare([initial]);
  const config = { main, sunConfig: sunPass.config, post, near: initial.near, far: initial.far };
  const data = { ...sunPass.blobs, ...blobs };
  const ranges = {};
  let off = 0;
  for (const [k, v] of Object.entries(data)) {
    ranges[k] = [off, v.byteLength];
    off += v.byteLength;
  }
  return { source, config: { ...config, ranges }, data: Buffer.concat(Object.values(data)), browser, anchor: initial };
}
// Separate validation. Held-out camera and light records are never sent to the renderer.
async function validate(stem, stone, dir, n, params) {
  const T = await import(require("node:url").pathToFileURL(path.resolve("assets/js/three.module.min.js")).href);
  const camera = new T.PerspectiveCamera(38, 16 / 9, params.config.near, params.config.far);
  const { main, ranges } = params.config;
  const blocks = main.poses[0].map((row) => new Float32Array(params.data.buffer, params.data.byteOffset + ranges[row.local][0], 148));
  const update = constantWriter(T, main.sources, blocks);
  const checks = [];
  for (const [i, pose] of views.entries()) {
    const f = json(dir, i + 1 + "-camera");
    checkWell(params.anchor, f);
    moveCamera(T, camera, pose);
    assert.deepEqual(camera.matrixWorldInverse.toArray(), f.view);
    const { eye, local } = update(camera);
    for (const [j, d] of f.draws.entries()) {
      const block = new Float32Array(r.material(d));
      assert.deepEqual(local.subarray(j * 192, j * 192 + 148), block);
      const lighting = new Float32Array(r.lights(d.uniforms)),
        off = params.data.byteOffset + ranges[main.poses[0][j].lighting][0];
      const common = new Float32Array(params.data.buffer.slice(off, off + 872 * 4));
      common.set(eye);
      assert.deepEqual(common, lighting);
    }
    checks.push({ local: sha(local), view: sha(eye) });
  }
  return checks;
}
module.exports = { prepare, validate };
