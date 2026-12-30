// Run from the site root. Uses only the current cache and lighting inputs.
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const include = (name) => import(pathToFileURL(path.resolve("assets/js/home-scene/" + name + ".mjs")));
const { decodeStaticLightArrays } = await include("static-light-cache-codec");
const { sphereQuadrature, skyBasis, deringL1, accumulateL1 } = await include("light-trace-core");
const root = process.argv[2];
const u = JSON.parse(fs.readFileSync(path.join(root, "frames.json"))).data[0].surface.values;
const cache = JSON.parse(fs.readFileSync("assets/models/home/static-light-field.json"));
const config = JSON.parse(cache.configuration);
assert.equal(config.regions[10].id, "library-upper");
const n = config.practicalSources.length + 3,
  m = cache.probes.length;
const { transport, moments } = decodeStaticLightArrays(cache, m * n * 12, m * 64 * 4);
// The live light uniforms provide 1/2(zenith + horizon) * pi, ground * pi and
// the fallback quadrature's DC. Invert this 3x3 transform for each channel.
// Check the result against the unused Y coefficient. No image measurements.
const basis = new Float64Array(12);
for (const ray of sphereQuadrature(8)) accumulateL1(basis, 0, skyBasis(ray.direction), ray.direction, ray.weight);
const colors = [[], [], []];
let residual = 0;
for (let i = 0; i < 3; i++) {
  const gh = u["hemisphereLights[0].groundColor"][i] / Math.PI;
  const sum = (2 * u["hemisphereLights[0].skyColor"][i]) / Math.PI;
  const z = (u["slfFallback[0]"][0][i] - basis[2] * gh - basis[1] * sum) / (basis[0] - basis[1]);
  colors[0].push(z);
  colors[1].push(sum - z);
  colors[2].push(gh);
  residual = Math.max(residual, Math.abs(colors.reduce((s, r, j) => s + r[i] * basis[6 + j], 0) - u["slfFallback[0]"][2][i]));
}
console.log("held-out fallback residual", residual);
assert(residual < 1e-6);
const probes = [];
for (const p of [86, 87]) {
  const { position, valid } = cache.probes[p];
  assert(valid);
  const v = new Float64Array(12);
  const zeros = [];
  for (let i = 0; i < n; i++) {
    const t = transport.slice((p * n + i) * 12, (p * n + i + 1) * 12);
    if (i < 3) t.forEach((x, k) => (v[k] += x * colors[i][k % 3]));
    else if (t.some((x) => x !== 0)) {
      const a = config.practicalSources[i - 3];
      const index = u["installLineA[0]"].findIndex((x, j) =>
        x.every((y, k) => Math.abs(0.5 * (y + u["installLineB[0]"][j][k]) - a.position[k]) < 1e-5)
      );
      assert(index >= 0 && u["installLineColor[0]"][index].every((x) => x === 0));
      zeros.push(index);
    }
  }
  deringL1(v);
  probes.push({ p, position, zeros, v: Array.from(Float32Array.from(v)), moments: Array.from(moments.slice(p * 256, (p + 1) * 256)) });
}
fs.writeFileSync(process.argv[3], JSON.stringify({ signature: cache.signature, colors, residual, probes }));
