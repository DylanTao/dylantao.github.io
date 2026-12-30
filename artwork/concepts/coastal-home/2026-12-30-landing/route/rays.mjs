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
const views = [
  [
    "steps",
    [-13.51, -4.850173854827881, -11],
    Math.PI,
    -0.46,
    [
      [165, 208],
      [277, 184],
      [897, 287],
      [498, 137],
      [514, 461],
      [505, 300],
      [267, 360],
    ],
  ],
  [
    "in",
    [-10.3, -5.165696048736573, -12.96],
    -Math.PI / 2,
    -0.37,
    [
      [510, 385],
      [506, 452],
      [510, 492],
      [511, 561],
      [561, 218],
      [343, 141],
      [657, 134],
      [584, 128],
    ],
  ],
];
const rows = [];
for (const [view, eye, yaw, pitch, pixels] of views) {
  const f = V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)),
    r = f.clone().cross(y).normalize(),
    u = r.clone().cross(f);
  for (const [x, j] of pixels) {
    const ray = new T.Raycaster(
      V(...eye),
      f
        .clone()
        .multiplyScalar(F)
        .addScaledVector(r, x + 0.5 - 512)
        .addScaledVector(u, 320 - j - 0.5)
        .normalize(),
      0,
      9
    );
    const hit = ray.intersectObjects([coast, shell], true)[0];
    if (!hit) {
      console.log("miss", x, j);
      continue;
    }
    const { point, face, faceIndex, object: m, barycoord } = hit;
    const idx = [face.a, face.b, face.c],
      a = m.geometry.attributes;
    const wt = barycoord || T.Triangle.getBarycoord(m.worldToLocal(point.clone()), ...idx.map((k) => V().fromBufferAttribute(a.position, k)), V());
    const interp = (attr) =>
      attr
        ? V()
            .addScaledVector(V().fromBufferAttribute(attr, idx[0]), wt.x)
            .addScaledVector(V().fromBufferAttribute(attr, idx[1]), wt.y)
            .addScaledVector(V().fromBufferAttribute(attr, idx[2]), wt.z)
        : null;
    const n = new T.Matrix3().getNormalMatrix(m.matrixWorld);
    const row = {
      view,
      x,
      y: j,
      point: rounded(point),
      mesh: m.name,
      material: m.material.name,
      faceIndex,
      face: rounded(face.normal.clone().applyNormalMatrix(n)),
      normal: rounded(interp(a.normal).applyNormalMatrix(n)),
      vertexColor: a.color ? rounded(interp(a.color)) : null,
      base: rounded(m.material.color),
      threshold: !!m.userData.embeddedLiftThreshold,
    };
    rows.push(row);
  }
}
console.log(JSON.stringify(rows, null, 2));
