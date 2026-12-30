// Run from the site root using Node 24. Standard output is the compact CPU evidence.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { airUniforms, hazeCPU } from "./air.mjs";
const site = (path) => import(pathToFileURL(resolve("assets/js", path)).href);
const { PerspectiveCamera, Vector3 } = await site("three.module.min.js");
const { ATMOSPHERE, buildTransmittanceTable, buildMultipleScatteringTable, skyRadiance, luminance, moonPosition } =
  await site("home-scene/atmosphere-model.mjs");
const { apparentDirection, skyLighting, HAZE, SEA_LEVEL, SKY_KNEE } = await site("home-scene/atmosphere.mjs");
const { LA_JOLLA, coastalDaylight } = await site("home-scene/daylight.mjs");
const digest = (buffer) => createHash("sha256").update(buffer).digest("hex");
const metadata = JSON.parse(readFileSync("artwork/concepts/coastal-home/2026-12-30-surf-post/1440.json"));
const sun = apparentDirection(coastalDaylight("2026-06-21", 900).direction);
const moon = moonPosition(Date.parse("2026-06-21T15:00:00-07:00"), LA_JOLLA);
const light = skyLighting({
  sun,
  moon: apparentDirection(moon.direction),
  moonIllumination: moon.illumination,
  marine: 0,
});
// Deliberately independent of the two-row interpolation, storage rounding, clip-to-ray
// reconstruction and exact exponential formula under test. Only optical functions and the
// physical constants are shared. 128 sky steps, 256 midpoint samples along the air path.
const transmittance = buildTransmittanceTable(256, 64, ATMOSPHERE, 96);
const tables = {
  transmittance,
  multiple: buildMultipleScatteringTable(transmittance, 32, 16, 20, ATMOSPHERE, 32),
};
function reference(eye, d, length, color) {
  const az = Math.atan2(d.z, d.x);
  const rgb = skyRadiance([Math.cos(az) * 0.99905, 0.0436, Math.sin(az) * 0.99905], sun, { steps: 128, tables }).map((v, i) => v * light.skyScale[i]);
  const source = rgb.map(
    (v, i) => v / (1 + luminance(rgb) / SKY_KNEE) + light.night.horizon[i] + (light.night.zenith[i] - light.night.horizon[i]) * 0.0436 ** 0.45
  );
  let tau = 0;
  for (let i = 0; i < 256; i++) {
    const height = Math.max(0.5, eye.y - SEA_LEVEL) + (d.y * length * (i + 0.5)) / 256;
    tau += (HAZE.density * Math.exp(-height / HAZE.scaleHeight) * length) / 256;
  }
  const T = Math.exp(-tau);
  return {
    T,
    rgb: source.map((x, c) => T * color[c] + (1 - T) * HAZE.albedo * x),
  };
}
function camera(eye, target) {
  const cam = new PerspectiveCamera(38, 16 / 9, 0.05, 300);
  cam.position.fromArray(eye);
  cam.lookAt(...target);
  cam.updateMatrixWorld();
  return {
    cam,
    view: cam.matrixWorldInverse.toArray(),
    projection: cam.projectionMatrix.toArray(),
  };
}
const peak = (a, b) => Math.max(...a.slice(0, 3).map((v, i) => Math.abs(v - b[i])));
const d24 = (z) => Math.round(z * 16777215) / 16777215;
function project(p, cam) {
  const { x, y, z } = p.clone().project(cam);
  return { uv: [(x + 1) / 2, (y + 1) / 2], depth: d24((z + 1) / 2) };
}
const threshold = 1 / 1024;
const result = {
  method: "Synthetic rays on surf-post camera poses, CPU only",
  threshold,
  uboBytes: 6352,
  poses: [],
  tested: 0,
  over: 0,
  alphaChanges: 0,
  noAirOver: 0,
  wrongDepthOver: 0,
  peak: 0,
};
const target = [3, -0.2, -2.4];
const sparse = process.argv.includes("--sparse");
const rows = sparse ? [17, 359, 712] : [17, 179, 359, 539, 712];
const cols = sparse ? [19, 639, 1265] : [19, 319, 639, 959, 1265];
for (const { i, camera: eye, shadow } of metadata.frames.slice(0, 3)) {
  const v = camera(eye, target),
    { cam } = v;
  const u = airUniforms(v);
  const sm = shadow[0].slice(1);
  const skyDirection = new Vector3(-sm[2], -sm[6], -sm[10]).normalize();
  assert(skyDirection.distanceTo(new Vector3(...sun)) < 1e-10);
  assert.equal(u.byteLength, 6352);
  assert.deepEqual(u, airUniforms({ view: v.view, proj: v.projection }));
  const pose = { i, uboHash: digest(u), peak: 0 };
  function check(d, length, color) {
    const point = cam.position.clone().addScaledVector(d, length);
    const { uv, depth } = project(point, cam);
    const ref = reference(cam.position, d, length, color);
    const rgba = hazeCPU(u, color, uv, depth);
    assert(rgba.every(Number.isFinite) && rgba[3] >= 0);
    const error = peak(ref.rgb, rgba);
    result.tested++;
    result.over += Number(error > threshold);
    result.alphaChanges += Number(rgba[3] !== color[3]);
    result.noAirOver += Number(peak(ref.rgb, color) > threshold);
    result.wrongDepthOver += Number(peak(ref.rgb, hazeCPU(u, color, uv, 0.95)) > threshold);
    result.peak = Math.max(result.peak, error);
    pose.peak = Math.max(pose.peak, error);
    return {
      distance: length,
      depth,
      T: ref.T,
      reference: ref.rgb,
      actual: rgba.slice(0, 3),
    };
  }
  const center = new Vector3(...target).sub(cam.position);
  const length = center.length();
  pose.centerOnBlack = check(center.normalize(), length, [0, 0, 0, 1]);
  for (const y of rows)
    for (const x of cols) {
      const d = new Vector3((2 * (x + 0.5)) / 1280 - 1, (2 * (y + 0.5)) / 720 - 1, 0).unproject(cam).sub(cam.position).normalize();
      check(d, 12, [0.25, 0.125, 0.0625, 1]);
      check(d, 28, [0, 0, 0, 0.5]);
      check(d, 48, [0.625, 0.5, 0.375, 1]);
      check(d, 80, [1.5, 0.875, 0.25, 1]);
    }
  result.poses.push(pose);
}
const horizontal = camera([0, 17, -44], [0, 17, -92]);
const h = airUniforms(horizontal);
function centerAt(v, u, length) {
  const xyz = v.cam.getWorldDirection(new Vector3()).multiplyScalar(length).add(v.cam.position);
  const { uv, depth } = project(xyz, v.cam);
  return hazeCPU(u, [0, 0, 0, 1], uv, depth);
}
const r = reference(horizontal.cam.position, new Vector3(0, 0, -1), 48, [0, 0, 0, 1]);
result.horizontalError = peak(r.rgb, centerAt(horizontal, h, 48));
assert(result.horizontalError <= threshold);
assert.equal(centerAt(horizontal, h, 181)[3], -1);
assert.equal(hazeCPU(h, [1, 1, 1, 1], [0.5, 0.5], 1)[3], -1);
assert.equal(hazeCPU(h, [1, 1, 1, 1], [2, 0.5], 0.9)[3], -1);
assert.equal(centerAt(horizontal, airUniforms({ ...horizontal, hazeDissolve: [20, 150] }), 48)[3], -1);
const water = camera([0, 17, -44], [0, -10, -180]);
assert.equal(centerAt(water, airUniforms(water), 139)[3], -1);
assert.throws(() => airUniforms({ ...horizontal, minute: 1180 }), /Only high sun/);
result.guards = ["far land", "sky", "invalid UV", "early dissolve", "sea edge", "low sun"];
result.shaderHash = digest(readFileSync(new URL("./air.wgsl", import.meta.url), "utf8").replaceAll("\r\n", "\n"));
console.log(JSON.stringify(result, null, 2));
assert.equal(result.tested, sparse ? 111 : 303);
assert.equal(result.over + result.alphaChanges, 0);
assert(result.wrongDepthOver > 100 && result.noAirOver > 100);
