// Independent CPU validation of each native capture, including exact mirror-to-camera transform.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict"),
  crypto = require("node:crypto");
const [dir, shore, flight] = process.argv.slice(2),
  read = (base, k = "inputs.json") => JSON.parse(fs.readFileSync(path.join(base, k)));
const { assets, frames } = read(dir),
  prior = read(shore),
  original = read(flight),
  expected = read(shore, "ocean.json");
for (const [k, v] of Object.entries(assets)) {
  const b = fs.readFileSync(path.join(dir, k));
  assert.equal(b.length, v.bytes);
  assert.equal(crypto.createHash("sha256").update(b).digest("hex"), v.hash, k);
}
for (const [k, v] of Object.entries(prior.assets)) assert.deepEqual(assets[k], v, k);
for (const [k, v] of Object.entries(original.frames[0].maps)) assert.deepEqual(frames[0].maps[k], v, k);
for (const name of Object.keys(assets)
  .filter((k) => /^1-/.test(k))
  .map((k) => k.slice(2))) {
  assert.equal(assets["1-" + name].hash, assets["6-" + name].hash, "Repeat " + name);
  assert.equal(new Set(frames.slice(1, 6).map((f, i) => assets[i + 1 + "-" + name].hash)).size, 5, "Movement " + name);
}
const multiply = (a, b) => Array.from({ length: 16 }, (_, k) => [0, 1, 2, 3].reduce((v, j) => v + a[(k % 4) + j * 4] * b[(k & 12) + j], 0));
for (const [i, f] of frames.entries()) {
  const u = f.water.uniforms,
    m = f.mirror;
  for (const k of ["w", "h", "view", "proj", "pose", "eye", "near", "far", "fov", "order", "counts"])
    assert.deepEqual(f[k], prior.frames[i][k], "Changed " + k);
  assert.deepEqual(m.eye, [f.eye[0], 2 * m.seaLevel - f.eye[1], f.eye[2]]);
  assert.deepEqual(u.coastalMirrorTexel, [1 / m.w, 1 / m.h].map(Math.fround));
  // The projection's XY and W are unchanged by the oblique near-plane replacement.
  const world = multiply(m.proj, m.view);
  for (let k = 0; k < 16; k++) {
    const row = k % 4;
    if (row === 2) continue;
    const value = row === 3 ? world[k] : (world[k] + world[(k & 12) + 3]) * 0.5;
    assert(Math.abs(Math.fround(value) - u.coastalProjection[k]) < 1e-6, "Oblique mirror mismatch " + i + " " + k);
  }
  const inv = multiply(world, u.coastalWorldFromClip);
  assert(
    inv.every((v, k) => Math.abs(v - Number(k % 5 === 0)) < 2e-6),
    "Oblique inverse " + i
  );
  const wave = { model: f.water.model, side: 0, depthWrite: true, depthTest: true, fft: false };
  for (const k of ["pacificTime", "oceanWaveCount", "oceanWindTurn", "surfBounds", "surfSize", "surfEnabled", "surfPoolCount"]) wave[k] = u[k];
  for (const k of ["oceanWaveA", "oceanWaveB", "oceanWaveScale", "surfPool"])
    wave[k] = Array.from({ length: k === "surfPool" ? 4 : u.oceanWaveCount }, (_, j) => u[k + "[" + j + "]"]).flat();
  assert.deepEqual(wave, expected, "Water state");
  if (i === 0 && process.argv.includes("--derive"))
    fs.writeFileSync(path.join(dir, "ocean.json"), JSON.stringify(wave, null, 2) + "\n", { flag: "wx" });
}
console.log(
  "All",
  Object.keys(assets).length,
  "files verified,",
  frames.length,
  "camera and mirror pairs.",
  frames.slice(1).map((f) => f.counts[12])
);
