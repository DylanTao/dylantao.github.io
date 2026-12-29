// Run with Node from the site root. Static delivered geometry, in web coordinates.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const source = (file) => import(pathToFileURL(resolve(file)).href);
const { Vector3 } = await source("assets/js/three.module.min.js");
const { nativeHouseGeometry } = await source("test/helpers/coastal-native-geometry.mjs");
const { createTriangleBVH, dot } = await source("assets/js/home-scene/light-trace-core.mjs");
const { coastalDaylight } = await source("assets/js/home-scene/daylight.mjs");
const base = pathToFileURL(resolve("assets/models/home") + "/");
const manifest = JSON.parse(readFileSync(new URL("manifest.json", base)));
const desk = manifest.rooms.find((r) => r.id === "study").desk;
// A lined opening inside the 0.80 × 1.20 m curb. Four cm per side
// for the frame and lining, with a folded glass top as in the garden trial.
const X = -10.4,
  Z = 5.5,
  bottom = 5.65,
  top = 10.74,
  W = 0.72,
  D = 1.12;
const positions = [],
  names = [],
  starts = [];
const a = new Vector3(),
  b = new Vector3(),
  c = new Vector3();
for (const file of [manifest.shell, manifest.coast, manifest.flora, manifest.hinterland.file, ...manifest.rooms.map((r) => r.file)]) {
  const root = await nativeHouseGeometry(file, manifest, base);
  root.traverse((o) => {
    if (!o.isMesh) return;
    const {
      index,
      attributes: { position: p },
    } = o.geometry;
    const at = (q, i) => q.fromBufferAttribute(p, index ? index.getX(i) : i).applyMatrix4(o.matrixWorld);
    const start = positions.length / 9;
    for (let i = 0; i < (index?.count ?? p.count); i += 3) {
      at(a, i);
      at(b, i + 1);
      at(c, i + 2);
      // Retain the full room-to-opening volume, and everything tall
      // enough to shade the top. Do not remove shelves or the ladder.
      if (
        Math.max(a.y, b.y, c.y) < top - 0.005 &&
        (Math.min(a.x, b.x, c.x) > -9 ||
          Math.max(a.x, b.x, c.x) < -13 ||
          Math.min(a.z, b.z, c.z) > 9.2 ||
          Math.max(a.z, b.z, c.z) < 3.3 ||
          Math.max(a.y, b.y, c.y) < 0.7)
      )
        continue;
      for (const v of [a, b, c]) positions.push(v.x, v.y, v.z);
    }
    if (start < positions.length / 9) {
      starts.push(start);
      names.push(o.name.replace(/ primitive \d+$/, ""));
    }
  });
}
const bvh = await createTriangleBVH(Float32Array.from(positions), new Float32Array(positions.length / 3));
const name = (h) => (h ? names[starts.findLastIndex((i) => h.triangle >= i)] : "clear");
const down = [0, -1, 0],
  up = [0, 1, 0];
// Require a solid ceiling at every sample in the unmodified building. Only
// replace the ceiling, rock and the planting inside the opening in the trial.
const cuts = new Set();
for (let i = -4; i <= 4; i++)
  for (let j = -6; j <= 6; j++) {
    let p = [X + i * 0.1, bottom - 0.04, Z + j * 0.1];
    let hit = bvh.ray(p, up, top - p[1]);
    assert.match(name(hit), /library_ceiling/);
    assert(Math.abs(hit.point[1] - bottom) < 0.001);
    while (hit) {
      cuts.add(name(hit));
      p = hit.point;
      hit = bvh.ray(p, up, top - p[1], 0.0001);
    }
  }
for (const part of cuts) assert.match(part, /library_ceiling|library_liftaway_roof|flora_(iceplant|dry_grass)/);
const samples = [];
for (const [id, pos] of desk.papers.entries()) {
  const hit = bvh.ray(pos, down, 0.02);
  assert.match(name(hit), /veined marble/);
  assert(Math.abs(hit.point[1] - 0.88) < 0.001);
  samples.push({ id: "paper-" + (id + 1), pos, n: up });
}
for (const y of [1.12, 2, 3.5, 4.4])
  for (const z of [5.6, 6.4, 7.2, 8, 8.8]) {
    const hit = bvh.ray([-10.4, y, z], [-1, 0, 0], 3);
    assert.match(name(hit), /library .* cloth/);
    assert(hit.normal[0] > 0.99);
    samples.push({ id: "shelf-" + y + "-" + z, pos: hit.point, n: hit.normal });
  }

// Reflection in the straight part is an unfolded grid of copies of the room.
// Use floor on both sides of zero. An odd cell reverses the component.
function fold(x, slope, span) {
  const q = (x + (top - bottom) * slope) / span + 0.5;
  const cell = Math.floor(q),
    sign = cell % 2 === 0 ? 1 : -1;
  return { x: sign * (q - cell - 0.5) * span, sign, hits: Math.abs(cell) };
}
for (const side of [-1, 1]) {
  const depth = top - bottom;
  const slope = (cells) => (side * cells * W) / depth;
  for (const [cells, exit, hits, sign] of [
    [0.25, 0.25, 0, 1],
    [0.75, 0.25, 1, -1],
    [1.25, -0.25, 1, -1],
    [1.75, -0.25, 2, 1],
  ]) {
    const ray = fold(0, slope(cells), W);
    assert.equal(ray.hits, hits);
    assert.equal(ray.sign, sign);
    assert(Math.abs(ray.x - side * W * exit) < 1e-10);
  }
}
// Cross section of the folded top. The opaque bronze is a 44 mm ridge,
// 17 mm transverse bar and 27 mm ends. Approximate these in the pane plane.
// Treat the ends and outer rims as opaque to avoid counting side light.
function through(x, z, u, v) {
  const a = fold(x, u, W),
    b = fold(z, v, D);
  const dx = u * a.sign,
    dz = v * b.sign;
  const roofHeight = Math.min(
    ...[-1, 1].map((side) => {
      const denom = 1 + side * 0.42 * dx;
      return denom > 0 ? (0.255 - side * 0.42 * a.x) / denom : Infinity;
    })
  );
  const px = Math.abs(a.x + dx * roofHeight),
    pz = Math.abs(b.x + dz * roofHeight);
  if (px < 0.022 || px >= 0.4 || pz < 0.0085 || pz >= 0.5865) return null;
  const p = [X + a.x, top, Z + b.x],
    ray = [dx, 1, dz];
  if (bvh.ray(p, ray, Infinity, 0.0001, true)) return null;
  return { hits: a.hits + b.hits, sx: a.sign, sz: b.sign };
}
assert.equal(through(0, 0.12, 0, 0), null, "ridge");
assert.equal(through(0.16, 0, 0, 0), null, "bar");
assert.equal(through(0.16, 0.12, 0, 0)?.hits, 0, "open pane");
function sky({ pos, n }, k) {
  let black = 0,
    lined = 0,
    clear = 0,
    open = 0;
  const depth = bottom - pos[1],
    steps = 1.5 * k;
  for (let i = 0; i < k; i++)
    for (let j = 0; j < steps; j++) {
      const x = W * ((i + 0.5) / k - 0.5),
        z = D * ((j + 0.5) / steps - 0.5);
      const v = [X + x - pos[0], depth, Z + z - pos[2]];
      // Horizontal aperture and receiver cosines, inverse square, uniform sky.
      const weight = (Math.max(0, dot(n, v)) * depth) / dot(v, v) ** 2;
      if (!weight || bvh.ray(pos, v, 1 - 0.0002, 0.0002, true)) continue;
      open++;
      clear += weight;
      const path = through(x, z, v[0] / depth, v[2] / depth);
      if (!path) continue;
      if (!path.hits) black += weight;
      lined += weight * 0.9 ** path.hits;
    }
  const factor = (100 * 0.8 * W * D) / (Math.PI * k * steps); // assumed clear-pane transmission .8
  return { black: black * factor, lined: lined * factor, limit: clear * factor, visible: (100 * open) / (k * steps) };
}
// A point sun may have more than one path to a sample. Count each minute
// once, even when it has several arriving beams. Use the site's civil clock.
const days = ["2026-03-20", "2026-06-21", "2026-09-22", "2026-12-21"].map((date) =>
  Array.from({ length: 930 }, (_, i) => coastalDaylight(date, 300 + i))
);
function sun({ pos, n }, day) {
  let dark = 0,
    bright = 0,
    start = null,
    last = null;
  for (const {
    minute,
    direction: [dx, h, dz],
  } of day) {
    if (h <= 0) continue;
    let paths = 0,
      straight = false;
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const v = [sx * dx, h, sz * dz];
        const t = (bottom - pos[1]) / h;
        const x = pos[0] + v[0] * t - X,
          z = pos[2] + v[2] * t - Z;
        if (Math.abs(x) >= W / 2 || Math.abs(z) >= D / 2 || dot(n, v) <= 0) continue;
        if (bvh.ray(pos, v, t - 0.001, 0.001, true)) continue;
        const path = through(x, z, v[0] / h, v[2] / h);
        if (!path || sx !== path.sx || sz !== path.sz) continue;
        if (!path.hits) straight = true;
        paths++;
      }
    if (straight) dark++;
    if (paths) {
      bright++;
      start ??= minute;
      last = minute;
    }
  }
  return [dark, bright, start, last];
}

// A fully mixing opal exit spreads the admitted power over the entire
// rectangle with Lambertian intensity. Integrate incident irradiance in
// reverse from uniformly distributed positions on the ceiling opening.
// A deterministic low-discrepancy sequence covers all four dimensions.
function radical(index, base) {
  let result = 0;
  for (let f = 1 / base; index; f /= base) {
    result += f * (index % base);
    index = Math.floor(index / base);
  }
  return result;
}
function mixing(samples) {
  let sum = 0;
  for (let i = 1; i <= samples; i++) {
    const x = (radical(i, 2) - 0.5) * W,
      z = (radical(i, 3) - 0.5) * D;
    const disk = radical(i, 5),
      s = Math.sqrt(disk / (1 - disk)),
      a = 2 * Math.PI * radical(i, 7);
    const path = through(x, z, s * Math.cos(a), s * Math.sin(a));
    if (path) sum += 0.9 ** path.hits;
  }
  return sum / samples;
}
const coarseMix = mixing(32768),
  mix = mixing(131072);
console.error("Mixing factors before pane and diffuser", coarseMix, mix);
assert(Math.abs(mix - coarseMix) < 0.003);
console.log(
  "surface,x_m,y_m,z_m,visible_aperture_pct,black_pct,lined_pct,mixed_pct,upper_bound_pct,max_sampling_change_pp,mar_min,jun_min,sep_min,dec_min,jun_first,jun_last,jun_no_bounce_min"
);
for (const sample of samples) {
  const coarse = sky(sample, 128),
    fine = sky(sample, 256);
  const delta = Math.max(
    0.8 * Math.abs(coarse.limit * coarseMix - fine.limit * mix),
    ...["black", "lined"].map((key) => Math.abs(fine[key] - coarse[key]))
  );
  const lit = days.map((day) => sun(sample, day));
  assert(delta < 0.02, "Refine the sampling grid at " + sample.id);
  assert(fine.black <= fine.lined && fine.lined <= fine.limit + 1e-9);
  console.log(
    [
      sample.id,
      ...sample.pos.map((v) => v.toFixed(4)),
      ...[fine.visible, fine.black, fine.lined, fine.limit * mix * 0.8, fine.limit, delta].map((v) => v.toFixed(5)),
      ...lit.map((row) => row[1]),
      lit[1][2],
      lit[1][3],
      lit[1][0],
    ].join(",")
  );
}
