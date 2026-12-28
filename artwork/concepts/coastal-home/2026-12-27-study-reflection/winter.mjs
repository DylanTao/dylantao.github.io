// Run with Node from the site root. The input is the identical opaque triangle
// collection and signed light-probe snapshot used in the browser.
import fs from "node:fs";
import assert from "node:assert/strict";
import path from "node:path";
import { pathToFileURL } from "node:url";
const [source, output] = process.argv.slice(2);
const loader = (name) => import(pathToFileURL(path.resolve(name)));
const scene = (name) => loader("assets/js/home-scene/" + name + ".mjs");
const { createLoungeTracer } = await loader("bin/coastal_lounge_solar_bake.mjs");
const { sampleOctahedralMoments } = await scene("static-light-field");
const { normalize, octEncode, dot, createTriangleBVH, evaluateL1 } = await scene("light-trace-core");
const { coastalDaylight, LA_JOLLA } = await scene("daylight");
const { apparentDirection, marineLayerAt, moonPosition, skyLighting } = await scene("atmosphere");
const { rainAt, weatherAt } = await scene("coastal-weather");
const { geometryFingerprint, triangleFingerprint, snapshot } = JSON.parse(fs.readFileSync(path.join(source, "snapshot.json")));
const config = JSON.parse(snapshot.configuration);
const manifest = JSON.parse(fs.readFileSync("assets/models/home/manifest.json"));
assert.equal(snapshot.signature, manifest.staticLightFieldCache.signature);
const floats = (name) => new Float32Array(Uint8Array.from(fs.readFileSync(path.join(source, name + ".f32"))).buffer);
const coords = floats("positions"),
  colors = floats("albedo");
const { fingerprintLoungeTriangles } = await loader("bin/coastal_lounge_solar_geometry.cjs");
assert.equal(await fingerprintLoungeTriangles(coords, colors), triangleFingerprint);
const bvh = await createTriangleBVH(coords, colors);
const desk = manifest.rooms.find((r) => r.id === "study").desk;
const up = [0, 1, 0],
  face = [Math.sin(desk.recordYaw), 0, Math.cos(desk.recordYaw)];
const samples = [
  ["nearPaper", desk.papers[0], up],
  ["farPaper", desk.papers[1], up],
  ["turntable", desk.turntable, up],
  ...desk.records.map((p, i) => ["record" + (i + 1), p, face]),
];
const clamp = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const luminance = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const offset = (p, v, a) => p.map((x, i) => x + a * v[i]);
function key(date, minute) {
  const day = coastalDaylight(date, minute),
    utc = Date.parse(date + "T00:00:00Z") + (minute - day.offset * 60) * 60000;
  const sun = apparentDirection(day.direction),
    moon = moonPosition(utc, LA_JOLLA);
  const weather = weatherAt(date, minute, { utcMilliseconds: utc }),
    marine = marineLayerAt(weather, minute);
  const overcast = Math.max(smooth((marine - 0.62) / 0.38), (weather.cloudCover || 0) * 0.72, rainAt(weather, minute) * 0.95);
  const light = skyLighting({ sun, moon: apparentDirection(moon.direction), moonIllumination: moon.illumination, marine: overcast });
  return {
    date,
    minute,
    altitude: day.altitude,
    direction: normalize([sun[0], Math.max(sun[1], 0.03), sun[2]]),
    sun: day.altitude > 0 && light.sunLuminance >= light.moonLuminance ? light.sunColor : [0, 0, 0],
  };
}
const keys = ["2026-12-10", "2026-06-21"].flatMap((date) => [9 * 60, 12 * 60, 855, 975, 21 * 60].map((t) => key(date, t)));
const regions = ["study", "library"].map((id) => {
  const idx = config.regions.findIndex((r) => r.id === id),
    bounds = config.regions[idx],
    probes = snapshot.probes.slice(idx * 8, idx * 8 + 8);
  assert.ok(idx >= 0 && !bounds.frame);
  const traces = [0, 7].map((angle) => createLoungeTracer(bvh, probes, config.maxTraceDistance, (angle * Math.PI) / 180));
  return { id, idx, bounds, probes, traces };
});
function weights(position, n, { idx, bounds, probes }) {
  const { min, max } = bounds,
    unit = position.map((x, i) => (x - min[i]) / (max[i] - min[i]));
  const distance = Math.max(0, ...position.map((x, i) => Math.max(min[i] - x, x - max[i])));
  const support = (1 - smooth(distance / 0.25)) / (0.25 + unit.reduce((s, f) => s + (f - 0.5) ** 2, 0)) ** 2;
  const f = unit.map((x) => clamp(2 * x - 0.5)),
    origin = offset(position, n, 0.035);
  const factors = probes.map(({ valid, position: p }, k) => {
    if (!valid) return 0;
    const tri = f.reduce((s, x, a) => s * ((k >> a) & 1 ? x : 1 - x), 1);
    const v = offset(origin, p, -1),
      d = normalize(v);
    const [first, second] = sampleOctahedralMoments(snapshot.moments, idx * 8 + k, Math.sqrt(config.raysPerProbe), octEncode(d));
    const variance = Math.max(0.0001, second - first * first),
      excess = Math.max(0, Math.hypot(...v) - first);
    return tri * (variance / (variance + excess * excess)) ** 3 * Math.max(0.05, (1 - dot(n, d)) * 0.5) ** 2;
  });
  const sum = Math.max(
    1e-6,
    factors.reduce((s, x) => s + x, 0)
  );
  return { support, factors: factors.map((x) => x / sum) };
}
// Equal-weight cosine hemisphere samples directly on the surface. This avoids
// the low-order directional approximation and interpolation between probes.
function measure(position, n, N, angle) {
  const response = keys.map(() => 0),
    seen = keys.map(() => 0);
  const u = n[1] ? [1, 0, 0] : [0, 1, 0],
    v = n[1] ? [0, 0, 1] : [-n[2], 0, n[0]];
  const origin = offset(position, n, 0.035);
  for (let i = 0; i < N; i++) {
    const phi = angle + i * Math.PI * (3 - Math.sqrt(5)),
      r = Math.sqrt((i + 0.5) / N);
    const d = n.map((x, a) => x * Math.sqrt(1 - r * r) + r * (u[a] * Math.cos(phi) + v[a] * Math.sin(phi)));
    const hit = bvh.ray(origin, d, config.maxTraceDistance);
    if (!hit) continue;
    const at = offset(offset(hit.point, hit.normal, 0.002), d, -0.002);
    for (const [j, { direction, sun }] of keys.entries()) {
      const cosine = dot(direction, hit.normal);
      if (cosine <= 0 || !luminance(sun) || bvh.ray(at, direction, 64, 0.001, true)) continue;
      // The Lambertian 1/pi cancels the cosine sampler's pi.
      response[j] += (cosine * luminance(Array.from(hit.albedo, (rho, k) => rho * sun[k]))) / N;
      seen[j]++;
    }
  }
  return response.map((y, i) => ({ y, seen: seen[i] }));
}
const tables = keys.map((light) => ({
  ...light,
  deltas: regions.map(({ id, idx, traces }) => ({ id, idx, values: traces.map((trace) => [...trace(light.direction, light.sun)]) })),
}));
fs.writeFileSync(path.join(source, "tables.json"), JSON.stringify(tables));
const rows = [];
for (const [name, p, n] of samples) {
  const w = regions.map((r) => weights(p, n, r)),
    sum = w[0].support + w[1].support;
  const frac = w.map((x) => x.support / sum);
  const dense = [0, 0.12217304763960307].map((angle) => measure(p, n, 16384, angle));
  const check = measure(p, n, 65536, 0);
  for (const [j, light] of keys.entries()) {
    const cage = regions.map(({ traces }, r) =>
      traces.map((trace) => {
        const co = trace(light.direction, light.sun);
        return w[r].factors.reduce((y, f, i) => y + f * luminance(evaluateL1(co, n, 12 * i)), 0);
      })
    );
    const probe = [0, 1].map((k) => frac[0] * cage[0][k] + frac[1] * cage[1][k]);
    rows.push({ name, p, n, study: frac[0], j, cage, probe, dense: dense.map((x) => x[j]), check: check[j] });
  }
}
for (const row of rows.filter((r) => [2, 3].includes(r.j)))
  console.log(
    row.name,
    row.j,
    [row.study, ...row.probe, ...row.dense.map((a) => a.y), row.check.y].map((x) => Number(x.toPrecision(3))).join(" "),
    row.check.seen
  );
fs.writeFileSync(output, JSON.stringify({ signature: snapshot.signature, geometryFingerprint, triangleFingerprint, keys, rows }, null, 2) + "\n");
