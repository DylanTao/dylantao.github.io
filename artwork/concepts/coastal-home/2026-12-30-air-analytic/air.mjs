// Node 24, run from the site root. No native image, GPU table or reference color is an input.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const site = (path) => import(pathToFileURL(resolve("assets/js", path)).href);
const { Matrix4 } = await site("three.module.min.js");
const { HAZE, SEA_LEVEL, SKY_KNEE, VIEW_ALTITUDE, apparentDirection, skyLighting } = await site("home-scene/atmosphere.mjs");
const { ATMOSPHERE, buildTransmittanceTable, buildMultipleScatteringTable, skyRadiance, marineLayerAt, moonPosition } =
  await site("home-scene/atmosphere-model.mjs");
const { LA_JOLLA, coastalDaylight } = await site("home-scene/daylight.mjs");
const { weatherAt, rainAt } = await site("home-scene/coastal-weather.mjs");
const { SEA_PLANE } = await site("home-scene/sea-optics.mjs");

const mix = (a, b, f) => a + (b - a) * f;
let tables;
function scatteringTables() {
  if (tables) return tables;
  // atmosphere.mjs:709-720. The low-resolution CPU defaults are for lighting only.
  const transmittance = buildTransmittanceTable(256, 64, ATMOSPHERE, 96);
  transmittance.data = new Float16Array(transmittance.data);
  const multiple = buildMultipleScatteringTable(transmittance, 32, 16, 20, ATMOSPHERE, 32);
  // The GPU lifts negative solar cosines before half storage. Only positive-cosine
  // columns are reachable here (sun.y >= .55, above-horizon, altitude <= 100 km).
  multiple.data = new Float16Array(multiple.data);
  tables = { transmittance, multiple };
  return tables;
}

const skies = new Map();
function midday(dateKey, minute) {
  const key = dateKey + " " + minute;
  if (skies.has(key)) return skies.get(key);
  const daylight = coastalDaylight(dateKey, minute);
  const utc = Date.parse(dateKey + "T00:00:00Z") + (minute - daylight.offset * 60) * 60000;
  const weather = weatherAt(dateKey, minute, { utcMilliseconds: utc });
  const sun = apparentDirection(daylight.direction);
  assert(
    sun[1] >= 0.55 && marineLayerAt(weather, minute) === 0 && rainAt(weather, minute) === 0 && !weather.cloudCover,
    "Only high sun and clear air without a volume march or cloud deck are supported"
  );
  const moon = moonPosition(utc, LA_JOLLA);
  const light = skyLighting({
    sun,
    moon: apparentDirection(moon.direction),
    moonIllumination: moon.illumination,
    marine: 0,
  });
  const storage = Math.min(2 ** 20, Math.max(1, 1e-3 / Math.max(light.daylightIlluminance, 1e-12)));
  const r = ATMOSPHERE.bottomRadius,
    h = r + VIEW_ALTITUDE;
  const horizon = Math.PI - Math.acos(Math.sqrt(h * h - r * r) / h);
  const row = (1 - Math.sqrt(1 - Math.acos(0.0436) / horizon)) * 0.5 * 107;
  assert(Math.floor(row) === 44);
  const directionSun = [Math.sqrt(1 - sun[1] * sun[1]), sun[1], 0];
  const strip = new Float16Array(2 * 192 * 4);
  for (let j = 0; j < 2; j++) {
    const angle = horizon * (1 - (1 - (2 * (j + 44)) / 107) ** 2);
    for (let i = 0; i < 192; i++) {
      const a = 1 - 2 * (i / 191) ** 2;
      const dir = [Math.sin(angle) * a, Math.cos(angle), Math.sin(angle) * Math.sqrt(1 - a * a)];
      const rgb = skyRadiance(dir, directionSun, {
        altitude: VIEW_ALTITUDE,
        steps: 40,
        tables: scatteringTables(),
      });
      strip.set(
        rgb.map((v) => v * storage),
        4 * (192 * j + i)
      );
    }
  }
  const night = light.night.horizon.map((v, c) => mix(v, light.night.zenith[c], 0.0436 ** 0.45));
  const result = {
    sun,
    row,
    strip,
    night,
    scale: light.skyScale.map((v) => v / storage),
  };
  skies.set(key, result);
  return result;
}

function invert(array) {
  assert.equal(array.length, 16);
  const m = new Matrix4().fromArray(array);
  assert(Math.abs(m.determinant()) > 1e-12, "Noninvertible camera matrix");
  return m.invert().elements;
}

// `view` and `projection` are the pre-haze GL matrices, column-major and unflipped.
// The supplied dissolve interval may narrow the modeled land footprint.
export function airUniforms({ view, proj, projection = proj, dateKey = "2026-06-21", minute = 900, hazeDissolve }) {
  const p = invert(projection),
    w = invert(view);
  assert(Math.abs(projection[11] + 1) < 1e-6 && projection[10] < -1, "Expected finite GL perspective");
  const far = projection[14] / (projection[10] + 1);
  const start = Math.min(0.6 * far, hazeDissolve?.[0] ?? Infinity);
  assert(start > 0 && w[13] > SEA_LEVEL);
  const { sun, row, strip, scale, night } = midday(dateKey, minute);
  const [x, z] = SEA_PLANE.center,
    b = SEA_PLANE.size / 2;
  const u = new Float32Array([
    ...p,
    ...w,
    HAZE.density,
    HAZE.scaleHeight,
    HAZE.albedo,
    SEA_LEVEL,
    ...sun,
    row - 44,
    ...scale,
    SKY_KNEE,
    ...night,
    start,
    x - b,
    x + b,
    z - b,
    z + b,
    ...strip,
  ]);
  assert(u.length === 1588 && u.every(Number.isFinite));
  return u;
}

function multiply(u, base, v) {
  return Array.from({ length: 4 }, (_, r) => v.reduce((sum, x, i) => sum + u[base + 4 * i + r] * x, 0));
}

// CPU diagnostic for the shader. Alpha -1 signals that a different pass is required.
export function hazeCPU(u, color, uv, depth) {
  const invalid = [0, 0, 0, -1];
  if (!(depth >= 0 && depth < 0.999999) || !uv.every((x) => x >= 0 && x <= 1)) return invalid;
  const p = multiply(u, 0, [2 * uv[0] - 1, 2 * uv[1] - 1, 2 * depth - 1, 1]);
  const ray = multiply(
    u,
    16,
    p.slice(0, 3).map((v) => v / p[3])
  ).slice(0, 3);
  const dist = Math.hypot(...ray);
  if (!(dist > 0 && dist <= u[47])) return invalid;
  const [x, y, z] = ray.map((v) => v / dist);
  if (u[29] + y * dist < u[35] + 0.6) {
    const dx = Math.abs(x) > 1e-5 ? x : 1e-5,
      dz = Math.abs(z) > 1e-5 ? z : 1e-5;
    const exit = Math.min((u[dx < 0 ? 48 : 49] - u[28]) / dx, (u[dz < 0 ? 50 : 51] - u[30]) / dz);
    if (dist > 0.55 * Math.max(exit, 1)) return invalid;
  }
  const mag = Math.hypot(x, z),
    a = mag > 1e-5 ? x / mag : 1,
    b = mag > 1e-5 ? z / mag : 0;
  const cosine = (a * u[36] + b * u[38]) / Math.hypot(u[36], u[38]);
  const col = 191 * Math.sqrt(Math.min(1, Math.max(0, 0.5 - 0.5 * cosine))),
    i = Math.floor(col);
  const raw = [0, 1, 2].map((c) => {
    const sample = (row) => {
      const base = 52 + row * 768 + c;
      return mix(u[base + 4 * i], u[base + 4 * Math.min(191, i + 1)], col - i);
    };
    return mix(sample(0), sample(1), u[39]) * u[40 + c];
  });
  const shoulder = 1 + (0.2126 * raw[0] + 0.7152 * raw[1] + 0.0722 * raw[2]) / u[43];
  const base = u[32] * Math.exp(-Math.max(0.5, u[29] - u[35]) / u[33]),
    k = y / u[33];
  const tau = Math.abs(k * dist) < 1e-4 ? base * dist : (base * (1 - Math.exp(-k * dist))) / k;
  const T = Math.exp(-tau);
  return [...raw.map((v, c) => color[c] * T + (1 - T) * u[34] * (v / shoulder + u[44 + c])), color[3]];
}
