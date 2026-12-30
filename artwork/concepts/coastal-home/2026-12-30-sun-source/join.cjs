// Stage the five new lighting inputs for lit-shadow.cjs. Never copy a native map into the replay directory.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const hash = (b) => require("node:crypto").createHash("sha256").update(b).digest("hex");
const read = (d, n) => fs.readFileSync(path.join(d, n)),
  json = (d, n) => JSON.parse(read(d, n));
const [original, source, depth, sky, probes, geometry, dest] = process.argv.slice(2);
assert(dest && path.isAbsolute(dest) && !dest.toLowerCase().startsWith(process.cwd().toLowerCase()));
const info = json(original, "inputs.json");
assert.equal(info.frames.length, 4);
const base = json(geometry, "inputs.json");
for (const k of ["source", "assets", "browser"]) assert.deepEqual(info[k], base[k], k);
const atlas = json(sky, "atlas.json");
assert.equal(atlas.browser, info.browser);
assert.equal(atlas.atlas, atlas.repeat);
assert.equal(atlas.total.over, 0);
assert.equal(atlas.total.alpha, 0);
assert(atlas.total.noLandOver > 0 && atlas.total.peak <= 1 / 1024);
assert.equal(atlas.total.n, 532992);
const files = new Map();
const rows = [];
for (const [name, { hash: expected }] of Object.entries(info.assets)) {
  assert(/^[0-9]+-[a-zA-Z0-9]+$/.test(name), name);
  const b = read(original, name + ".bin");
  assert.equal(hash(b), expected);
  files.set(name + ".bin", b);
}
for (const [i, fr] of info.frames.entries()) {
  const geom = base.frames[i];
  for (const k of ["w", "h", "eye", "view", "proj", "seconds", "water"]) assert.deepEqual(fr[k], geom[k], k);
  assert.equal(fr.draws.length, geom.draws.length);
  for (const [j, d] of geom.draws.entries()) for (const [key, value] of Object.entries(d)) assert.deepEqual(fr.draws[j][key], value, key);
  const sun = json(source, "frame" + i + ".json"),
    rep = json(depth, "report" + i + ".json");
  assert.equal(sun.changed, 0);
  assert.equal(sun.freshHash, sun.depthHash);
  assert.equal(rep.native, sun.depthHash);
  assert.equal(sun.seconds, fr.seconds);
  assert(sun.eye.every((v, k) => Math.abs(v - fr.eye[k]) < 1e-5));
  assert.deepEqual(Object.keys(fr.maps).sort(), ["directionalShadowMap[0]", "envMap", "slfCoefficients", "slfMoments", "slfPositions"]);
  const maps = {};
  for (const [key, m] of Object.entries(fr.maps)) {
    const shadow = key === "directionalShadowMap[0]",
      reflection = key === "envMap";
    const name = i + "-" + m.file + ".bin";
    assert(/^\d-map-\d\.bin$/.test(name));
    const input = shadow ? read(depth, "gpu" + i + ".bin") : reflection ? read(sky, "atlas") : read(probes, key + ".bin");
    const expected = m.hash;
    assert.equal(input.length, m.w * m.h * (shadow ? 4 : reflection ? 8 : 16));
    if (shadow) {
      assert.equal(sun.depthHash, expected, "capture poses differ");
      assert.equal(rep.gpu, hash(input));
      assert.equal(rep.pass, true, "unresolved depth error");
    }
    if (reflection) {
      assert.equal(expected, atlas.reference);
      assert.equal(hash(input), atlas.atlas);
    } else assert.equal(hash(input), expected, key);
    m.hash = hash(input);
    maps[key] = { native: expected, rebuilt: m.hash };
    files.set(name, input);
  }
  for (const key of ["gl-lit", "gl-depth", "gl-albedo", "gl-surface"]) {
    const name = i + "-" + key;
    const ref = read(original, name);
    if (key !== "gl-lit") assert(ref.equals(read(geometry, name)), name);
    files.set(name, ref);
  }
  rows.push({ frame: i, w: fr.w, h: fr.h, seconds: fr.seconds, maps });
}
assert.deepEqual(rows[2].maps, rows[3].maps);
fs.mkdirSync(dest);
for (const [file, data] of files) fs.writeFileSync(path.join(dest, file), data, { flag: "wx" });
for (const [file, obj] of [
  ["inputs.json", info],
  ["sources.json", rows],
])
  fs.writeFileSync(path.join(dest, file), JSON.stringify(obj, null, 2) + "\n", { flag: "wx" });
console.log(rows.length, "frames staged at", info.frames[0].w, "px");
