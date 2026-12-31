// Accept the seven active phase/curvature rows only if they match the
// constants in the corresponding WGSL. No scene colour enters this check.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const shader = fs.readFileSync(path.join(__dirname, "bed.wgsl"), "utf8");
function compiledRows(key) {
  const start = "const " + key + " = array<vec4f, 7>(";
  const text = shader.split(start)[1].split(");")[0];
  const rows = Array.from(text.matchAll(/vec4f\(([^)]+)\)/g), (m) => m[1].split(",").map(Number));
  assert.equal(rows.length, 7, key);
  return rows.map((row) => row.map(Math.fround));
}
const expected = Object.fromEntries(["seaCausticWave", "seaCausticShape"].map((key) => [key, compiledRows(key)]));
function verifyBed(u, size) {
  const vec = (k, n) => {
    const v = Array.from(u[k] ?? []);
    assert(v.length === n && v.every(Number.isFinite), "Pacific input " + k);
    return v;
  };
  assert.equal(u.seabedReady, 1, "The coastal bathymetry must be ready");
  assert.equal(u.seaCausticCount, 7);
  for (const [key, rows] of Object.entries(expected)) {
    rows.forEach((row, i) => {
      const k = key + "[" + i + "]";
      assert.deepEqual(vec(k, 4), row, k);
    });
  }
  assert.deepEqual(vec("seabedBounds", 4), [-200, 0, 1 / 400, 1 / 80].map(Math.fround));
  assert.deepEqual(vec("oceanWindOrigin", 2), [0, -28]);
  assert.deepEqual(vec("directionalLightShadows[0].shadowMapSize", 2), size);
  assert(Number.isFinite(u["directionalLightShadows[0].shadowBias"]));
  vec("seaShadowMatrix", 16);
  assert(vec("seaSunDirection", 3)[1] > 0, "Daylight trial");
  vec("seaSunColor", 3);
  vec("cameraPosition", 3);
  vec("coastWindState", 4);
  assert(Number.isFinite(u.pacificTime));
  return true;
}
module.exports = { verifyBed };
