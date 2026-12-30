// CPU-only source for the cliff capture's 2026-06-21 exterior, 15:00 PDT.
// All light and transport are calculated before the reference files are opened.
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const clock = "2026-06-21T15:00:00-07:00";
export async function buildProbeTextures(repo = process.cwd(), { applyLounge = true } = {}) {
  assert.equal(new Uint8Array(new Uint16Array([1]).buffer)[0], 1, "little-endian Float32 textures required");
  const load = (name) => import(pathToFileURL(path.resolve(repo, "assets/js/home-scene", name + ".mjs")));
  const { decodeStaticLightArrays } = await load("static-light-cache-codec");
  const { deringL1 } = await load("light-trace-core");
  const { resolveRoutine } = await load("routine");
  const { coastalDaylight, LA_JOLLA } = await load("daylight");
  const { AMBIENT_FILL, skyLighting, apparentDirection, marineLayerAt, moonPosition } = await load("atmosphere");
  const { weatherAt, rainAt } = await load("coastal-weather");
  const { createWarmPracticals, practicalSourcesFor } = await load("warm-practicals");
  const { createLightInstallations, roomLightSources } = await load("light-installations");
  const THREE = await import(pathToFileURL(path.resolve(repo, "assets/js/three.module.min.js")));
  const model = (file) => fs.readFileSync(path.resolve(repo, "assets/models/home", file));
  const config = JSON.parse(model("manifest.json"));
  const cache = config.staticLightFieldCache;
  const bytes = model(cache.url);
  assert.equal(sha(bytes), cache.sha256, "the shipped field must match the manifest");
  const field = JSON.parse(bytes);
  assert.equal(field.signature, cache.signature);
  const settings = JSON.parse(field.configuration);
  const count = field.probes.length;
  const n = settings.practicalSources.length + 3;
  const side = Math.sqrt(settings.raysPerProbe);
  assert.equal(count, settings.regions.length * 8);
  const { moments, transport } = decodeStaticLightArrays(field, count * n * 12, count * side * side * 4);
  // atmosphere.mjs update() and environment.mjs setPalette(), without any draw or renderer.
  const utc = Date.parse(clock);
  const routine = resolveRoutine(config, new Date(utc));
  const { minute, dateKey } = routine;
  const daylight = coastalDaylight(dateKey, minute);
  const weather = weatherAt(dateKey, minute, { utcMilliseconds: utc });
  const t = Math.max(0, Math.min(1, (marineLayerAt(weather, minute) - 0.62) / (1 - 0.62)));
  const overcast = Math.max(t * t * (3 - 2 * t), (weather.cloudCover || 0) * 0.72, rainAt(weather, minute) * 0.95);
  const moon = moonPosition(utc, LA_JOLLA);
  const sun = apparentDirection(daylight.direction);
  const light = skyLighting({ sun, moon: apparentDirection(moon.direction), moonIllumination: moon.illumination, marine: overcast });
  const sky = [light.zenith, light.horizon, light.ground].map((rgb) => rgb.map((v) => v * AMBIENT_FILL));
  // Same lamp schedules and outside visit as controller.updateInstallations.
  const warm = createWarmPracticals(new THREE.Scene(), undefined, { sources: practicalSourcesFor(config) });
  const lamps = createLightInstallations(config);
  const visit = "outside";
  warm.update(daylight.daylight, { ...routine, schedule: routine.weekend ? config.weekend : config.weekday }, visit);
  lamps.update({ minute, daylight: daylight.daylight, activity: routine.id, visit });
  const powers = [...warm.lights.map((lamp) => lamp.intensity), ...lamps.indirectPowers()];
  assert.equal(powers.length, n - 3);
  assert.deepEqual(
    [...warm.sources, ...roomLightSources(config)].map((s) => s.id),
    settings.practicalSources.map((s) => s.id)
  );
  warm.dispose();
  lamps.dispose();
  // The fixed clock starts the visitor in the lounge. Its solar patch remains loaded
  // on switching to the exterior just before the four captures.
  assert.equal(routine.room, "lounge");
  const { decodeLoungeSolar } = await load("deferred/lounge-solar");
  const patch = model(cache.loungeSolar);
  assert.equal(sha(patch), cache.loungeSolarSha256);
  const direction = new THREE.Vector3(sun[0], Math.max(sun[1], 0.03), sun[2]).normalize().toArray();
  const solar = decodeLoungeSolar(JSON.parse(patch), cache.loungeSolarGeometry)([direction, light.sunColor]);
  const lounge = settings.regions.findIndex((r) => r.id === "lounge");
  assert.ok(lounge >= 0);
  const coefficients = new Float32Array(count * 16);
  const positions = new Float32Array(count * 4);
  const sh = new Float64Array(12);
  for (let p = 0; p < count; p++) {
    const { position, valid } = field.probes[p];
    positions.set([...position, Number(valid)], p * 4);
    sh.fill(0);
    for (let s = 0; s < n; s++) {
      const offset = (p * n + s) * 12;
      for (let k = 0; k < 12; k++) sh[k] += transport[offset + k] * (s < 3 ? sky[s][k % 3] : powers[s - 3]);
    }
    deringL1(sh);
    if (applyLounge && p >> 3 === lounge) for (let k = 0; k < 12; k++) sh[k] += solar[(p % 8) * 12 + k];
    for (let axis = 0; axis < 4; axis++) coefficients.set(sh.subarray(axis * 3, axis * 3 + 3), p * 16 + axis * 4);
  }
  const texture = (array, w, h) => {
    assert.equal(array.length, 4 * w * h);
    assert.ok(array.every(Number.isFinite));
    const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
    return { w, h, format: "rgba32float", hash: sha(bytes), bytes };
  };
  return {
    textures: {
      slfPositions: texture(positions, count, 1),
      slfMoments: texture(moments, side, side * count),
      slfCoefficients: texture(coefficients, 4, count),
    },
    lighting: {
      clock,
      visit,
      applyLounge,
      activity: routine.id,
      signature: field.signature,
      fieldSHA256: cache.sha256,
      loungeSHA256: cache.loungeSolarSha256,
      sky,
      powers,
      overcast,
      sun,
      sunColor: light.sunColor,
    },
  };
}
