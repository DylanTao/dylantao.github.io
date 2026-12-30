import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const local = (f) => import(pathToFileURL(resolve(f)));
const { THREE: T, loadNativeModel } = await local("test/helpers/coastal-native-avatar.mjs");
const { settleNorthCap, joinBeachSand, joinShoreStones, seatTidePools, fitPoolRims } = await local("assets/js/home-scene/north-cap.mjs");
const cfg = JSON.parse(readFileSync("assets/models/home/manifest.json"));
const [{ scene: coast }, { scene: shell }] = await Promise.all([cfg.coast, cfg.shell].map((f) => loadNativeModel(f)));
settleNorthCap(coast);
joinShoreStones(coast);
joinBeachSand(coast);
seatTidePools(coast);
fitPoolRims(coast, cfg.terrain.tidePools);
coast.updateMatrixWorld(true);
shell.updateMatrixWorld(true);
const F = 320 / Math.tan((31 * Math.PI) / 180),
  V = (...v) => new T.Vector3(...v),
  y = V(0, 1, 0),
  rounded = (p) => p.toArray().map((v) => +v.toFixed(4));
const { bindCliffLift } = await local("assets/js/home-scene/cliff-lift.mjs");
const lift = bindCliffLift(shell, cfg.cliffLift);
shell.updateMatrixWorld(true);
const views = [
  ["gate", [-13.52, -4.85017385482788, -12.48], 0, -0.4],
  ["arch", [-10.41, -5.15749254226685, -12.97], -Math.PI / 2, 0.09],
  ["in", [-10.3, -5.165696048736573, -12.96], -Math.PI / 2, -0.37],
];
const rows = [];
function look([view, eye, yaw, pitch], x, j) {
  const f = V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)),
    r = f.clone().cross(y).normalize(),
    u = r.clone().cross(f);
  const ray = new T.Raycaster(
    V(...eye),
    f
      .clone()
      .multiplyScalar(F)
      .addScaledVector(r, x + 0.5 - 512)
      .addScaledVector(u, 320 - j - 0.5)
      .normalize(),
    0,
    16
  );
  return ray;
}
import { returnJamb, depth, raise } from "./fixture.mjs";
import assert from "node:assert/strict";
const probes = [
  [0, 480, 406],
  [0, 572, 434],
  [0, 604, 347],
  [0, 488, 317],
  [1, 710, 254],
  [1, 719, 278],
  [1, 356, 210],
  [1, 348, 254],
  [2, 669, 507],
  [2, 673, 479],
  [2, 735, 8],
  [2, 510, 492],
];
function capture(label, list) {
  for (const [i, x, j] of list) {
    const v = views[i],
      ray = look(v, x, j),
      hits = ray.intersectObjects([coast, shell], true);
    const first = hits.find((h) => !h.object.material.name.includes("glass"));
    const glass = hits.find((h) => h.object.material.name.includes("glass"));
    const item = {
      mode: label,
      view: v[0],
      x,
      y: j,
      glass: glass?.object.material.name || null,
      hit: first?.object.name || null,
      point: first ? rounded(first.point) : null,
    };
    rows.push(item);
  }
}
// Trace the two areas at native screenshot resolution using the actual triangles.
function inspect(view, x0, x1, y0, y1, density = 1) {
  const [name, eye, yaw, pitch] = view;
  const f = V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)),
    r = f.clone().cross(y).normalize(),
    u = r.clone().cross(f);
  const lift = V(...eye),
    hits = new Float32Array((x1 - x0) * (y1 - y0)).fill(Infinity),
    label = [];
  for (const root of [coast, shell])
    root.traverse((o) => {
      if (!o.isMesh || !/shore_portal|coast_continuous_cliff_foundation/.test(o.name)) return;
      const p = o.geometry.attributes.position,
        idx = o.geometry.index.array;
      const pts = Array.from({ length: p.count }, (_, i) => V().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld));
      const xy = pts.map((pt) => {
        const d = pt.clone().sub(lift),
          s = d.dot(f);
        return [density * (512 + (F * d.dot(r)) / s) - 0.5, density * (320 - (F * d.dot(u)) / s) - 0.5, s];
      });
      const target = V(),
        ray = new T.Ray(lift, V());
      for (let i = 0; i < idx.length; i += 3) {
        const a = idx[i],
          b = idx[i + 1],
          c = idx[i + 2];
        const [ax, ay, az] = xy[a],
          [bx, by, bz] = xy[b],
          [cx, cy, cz] = xy[c];
        if (Math.max(az, bz, cz) < 0 || Math.min(az, bz, cz) > 16) continue;
        const near = Math.min(az, bz, cz) <= 0;
        const xmin = near ? x0 : Math.max(x0, Math.ceil(Math.min(ax, bx, cx))),
          xmax = near ? x1 : Math.min(x1, Math.floor(Math.max(ax, bx, cx)) + 1);
        if (xmin >= xmax) continue;
        const ymin = near ? y0 : Math.max(y0, Math.ceil(Math.min(ay, by, cy))),
          ymax = near ? y1 : Math.min(y1, Math.floor(Math.max(ay, by, cy)) + 1);
        if (ymin >= ymax) continue;
        for (let j = ymin; j < ymax; j++)
          for (let k = xmin; k < xmax; k++) {
            ray.direction
              .copy(f)
              .multiplyScalar(F)
              .addScaledVector(r, (k + 0.5) / density - 512)
              .addScaledVector(u, 320 - (j + 0.5) / density)
              .normalize();
            if (!ray.intersectTriangle(pts[a], pts[b], pts[c], o.material.side === T.FrontSide, target)) continue;
            const id = (j - y0) * (x1 - x0) + k - x0,
              d = target.distanceTo(lift);
            if (d < hits[id] && d < 16) {
              hits[id] = d;
              label[id] = o.name.includes("shore_portal") ? "P" : o.name.endsWith("_2") ? "B" : "C";
            }
          }
      }
    });
  const tally = { sky: 0, jamb: 0, foundation: 0, blueFace: 0 };
  for (let i = 0; i < hits.length; i++) tally[label[i] === "P" ? "jamb" : label[i] === "B" ? "blueFace" : label[i] === "C" ? "foundation" : "sky"]++;
  tally.firstSky = [...hits.keys()]
    .filter((i) => !Number.isFinite(hits[i]))
    .slice(0, 5)
    .map((i) => [x0 + (i % (x1 - x0)), y0 + Math.floor(i / (x1 - x0))]);
  return tally;
}
const portal = shell.getObjectByName("core_passage_finish_shore_portal__golden_coastal_sandstone");
const p = portal.geometry.attributes.position;
const old = p.array.slice();
function project(d, h) {
  p.array.set(old);
  for (let i = 0; i < 432; i++) {
    if (i < 216 && p.getX(i) < -11.9) p.setX(i, p.getX(i) - d);
    if (p.getY(i) > -4.716) p.setY(i, p.getY(i) + h);
  }
  p.needsUpdate = true;
  portal.geometry.computeBoundingBox();
  portal.geometry.computeBoundingSphere();
}

function region(mode) {
  const upper = inspect(views[1], 660, 736, 193, 303),
    side = inspect(views[1], 655, 692, 384, 472);
  const through = [
    [690, 226],
    [687, 236],
    [685, 221],
    [672, 403],
    [676, 420],
    [683, 447],
  ].map(([x, j]) => {
    const hit = look(views[1], x, j).intersectObjects([coast, shell], true)[0];
    return { x, y: j, name: hit?.object.name || null };
  });
  return { mode, upper, side, through };
}
const joint = [];
project(0.4, 0);
joint.push(region("400 mm"));
project(0.68, 0);
joint.push(region("680 mm, unchanged heights"));
project(0.68, 0.06);
joint.push(region("680 mm, both jambs raised 60 mm"));
project(0, 0);
capture("as built", probes);
lift.stageFilm(1);
shell.updateMatrixWorld(true);
capture(
  "car docked",
  probes.filter((p) => !p[0])
);
lift.releaseFilm();
shell.updateMatrixWorld(true);
await returnJamb(shell);
joint.push(region("final"));
const extra = [];
if (depth === 0.69 && raise === 0.065) {
  assert.equal(joint.at(-1).upper.sky, 0);
  assert.equal(joint.at(-1).side.blueFace, 0);
  for (const l of [2, 4]) {
    const upper = inspect(views[1], 676 * l, 706 * l, 212 * l, 242 * l, l);
    const lower = inspect(views[1], 655 * l, 690 * l, 383 * l, 472 * l, l);
    extra.push({
      samplesPerAxis: l,
      upperSky: upper.sky,
      sideBlue: lower.blueFace,
    });
    assert.equal(upper.sky, 0);
  }
}
capture(
  "final return",
  probes.filter((p) => p[0] !== 0)
);
assert.ok(rows.slice(0, 3).every((p) => p.hit?.includes("pit_floor")));
assert.ok(rows.slice(12, 15).every((p) => p.hit?.includes("cab__")));
assert.ok(rows.slice(16, 18).every((p) => p.hit?.includes("shore_portal")));
assert.ok(rows.slice(18, 20).every((p) => p.hit?.includes("lower_vault")));
assert.ok(rows.slice(20, 23).every((p) => p.hit?.includes("shore_portal")));
const sea = [];
for (const t of [0, 0.5, 1]) {
  lift.stageFilm(t);
  shell.updateMatrixWorld(true);
  for (const x of [-13.6, -13.51, -13.42]) {
    const eye = V(x, 0.001 - 6.451 * t + 1.6, -9.32);
    const hits = new T.Raycaster(eye, V(0, 0, -1), 0, 10)
      .intersectObjects([shell, coast], true)
      .filter((h) => !h.object.material.name.includes("glass"));
    assert.equal(hits.length, 0);
    sea.push({ eye: rounded(eye), openMetres: 10 });
  }
}
lift.releaseFilm();
const faces = [];
coast.traverse((m) => {
  if (!m.isMesh || !m.name.startsWith("coast_continuous_cliff_foundation")) return;
  const p = m.geometry.attributes.position,
    ix = m.geometry.index.array;
  const points = Array.from({ length: p.count }, (_, i) => V().fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld));
  for (let i = 0; i < ix.length; i += 3) {
    const tri = new T.Triangle(...Array.from(ix.subarray(i, i + 3), (j) => points[j]));
    if (new T.Box3(V(-13, -7, -13.75), V(-11, -5, -13.58)).intersectsTriangle(tri)) faces.push(tri);
  }
});
const sections = [];
for (const h of [-5.28, -5.45, -5.7, -6.15, -6.6, -6.67, -6.69, -6.7]) {
  const xs = [];
  for (const z of [-13.62, -13.65, -13.68, -13.72]) {
    const ray = new T.Ray(V(-11.1, h, z), V(-1, 0, 0)),
      tmp = V();
    let xmax = -Infinity;
    for (const t of faces) if (ray.intersectTriangle(t.a, t.b, t.c, false, tmp)) xmax = Math.max(xmax, tmp.x);
    xs.push(+xmax.toFixed(4));
  }
  sections.push({ y: h, xs });
}
console.log(
  JSON.stringify(
    {
      depth,
      raise,
      joint,
      extra,
      rows,
      sea,
      sectionZ: [-13.62, -13.65, -13.68, -13.72],
      sections,
    },
    null,
    2
  )
);
