import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const local = (f) => import(pathToFileURL(resolve(f)));
const { THREE: T } = await local("test/helpers/coastal-native-avatar.mjs");
const { nativeGeometry } = await local("test/helpers/coastal-native-geometry.mjs");
const module = (name) => local("assets/js/home-scene/" + name + ".mjs");
const { settleNorthCap, joinShoreStones, joinBeachSand, seatTidePools, fitPoolRims } = await module("north-cap");
const cfg = JSON.parse(readFileSync("assets/models/home/manifest.json")),
  perches = JSON.parse(readFileSync("assets/models/home/wildlife-perch-support.json"));
const coast = await nativeGeometry(cfg.coast);
const patches = perches.patches.filter((p) => p.kind === "rock");
const meshes = [];
coast.traverse((m) => {
  if (m.isMesh && /^(golden coastal sandstone|La Jolla bluff sandstone)$/.test(m.material.name)) meshes.push(m);
});
assert.equal(meshes.length, 2);
settleNorthCap(coast);
assert.equal(joinShoreStones(coast), 1783);
joinBeachSand(coast);
seatTidePools(coast);
assert.ok(fitPoolRims(coast, cfg.terrain.tidePools));
const vertices = [],
  coords = new Map(),
  triangles = [],
  facesByMesh = [],
  keysByMesh = [];
function vertex(p, q, k) {
  const key = p.toArray().join(",");
  let v = coords.get(key);
  if (!v) {
    v = { id: vertices.length, point: p, links: [], faces: [], self: null };
    vertices.push(v);
    coords.set(key, v);
  }
  v.links.push([q, k]);
  return v;
}
function root(v) {
  return v.self ? (v.self = root(v.self)) : v;
}
for (let q = 0; q < meshes.length; q++) {
  const m = meshes[q],
    position = m.geometry.attributes.position,
    index = m.geometry.index.array;
  const ids = Array.from({ length: position.count }, (_, i) =>
    vertex(new T.Vector3().fromBufferAttribute(position, i).applyMatrix4(m.matrixWorld), q, i)
  );
  keysByMesh.push(ids);
  facesByMesh.push([]);
  for (let j = 0; j < index.length; j += 3) {
    const vs = [ids[index[j]], ids[index[j + 1]], ids[index[j + 2]]];
    const tri = new T.Triangle(...vs.map((v) => v.point));
    const face = {
      q,
      id: j / 3,
      vs,
      tri,
      normal: tri.getNormal(new T.Vector3()),
      area: tri.getArea(),
    };
    triangles.push(face);
    facesByMesh[q].push(face);
    for (let v of vs) {
      v.faces.push(face);
      if (root(v) !== root(vs[0])) root(v).self = root(vs[0]);
    }
  }
}
const islands = new Map();
for (let v of vertices) {
  const r = root(v);
  if (!islands.has(r)) islands.set(r, { id: islands.size, vs: [], fs: [], box: new T.Box3() });
  const island = islands.get(r);
  island.vs.push(v);
  island.box.expandByPoint(v.point);
  v.island = island;
}
for (let f of triangles) f.vs[0].island.fs.push(f);
const ray = new T.Ray(new T.Vector3(), new T.Vector3(0, -1, 0)),
  hit = new T.Vector3();
const samples = patches.map((p) => {
  ray.origin.fromArray(p.origin);
  ray.origin.y += 0.3;
  let face = null,
    y = -Infinity;
  for (const f of triangles)
    if (ray.intersectTriangle(f.tri.a, f.tri.b, f.tri.c, false, hit) && hit.y > y) {
      y = hit.y;
      face = f;
    }
  return { patch: p, face, y, island: face.vs[0].island };
});
const fmt = (p) =>
  p
    .toArray()
    .map((v) => +v.toFixed(4))
    .join(" ");
const counts = (arr) =>
  arr.reduce((a, b) => {
    a[b] = (a[b] || 0) + 1;
    return a;
  }, {});
const shape = (s) => [
  s.id,
  s.vs.length,
  s.fs.length,
  fmt(s.box.min),
  fmt(s.box.max),
  counts(s.fs.map((f) => f.q)),
  counts(s.vs.map((v) => v.links.length)),
  s.fs.filter((f) => f.normal.y > 0.9999).length,
];
const rocks = [...new Set(samples.map((p) => p.island))];
function ranges(nums) {
  const result = [];
  for (const num of [...nums].sort((a, b) => a - b)) {
    const last = result.at(-1);
    if (last && last[1] + 1 === num) last[1]++;
    else result.push([num, num]);
  }
  return result.map(([a, b]) => (a === b ? a : a + "-" + b)).join(",");
}
const cap = (s) => s.fs.filter((f) => f.normal.y > 0.9999);
function edgesOf(fs) {
  const es = new Map();
  for (let f of fs)
    for (let k = 0; k < 3; k++) {
      const a = f.vs[k],
        b = f.vs[(k + 1) % 3];
      const key = a.id < b.id ? a.id + " " + b.id : b.id + " " + a.id;
      if (!es.has(key)) es.set(key, { a, b, fs: [] });
      es.get(key).fs.push(f);
    }
  return [...es.values()];
}
function component(mesh, label) {
  const idx = mesh.geometry.index.array,
    s = mesh.geometry.attributes.skinIndex,
    owner = (i) => mesh.skeleton.bones[s.getX(i)].name;
  const vertices = new Map(),
    faces = [];
  for (let i = 0; i < s.count; i++) if (owner(i) === label) vertices.set(i, mesh.getVertexPosition(i, V()).applyMatrix4(mesh.matrixWorld));
  for (let k = 0; k < idx.length; k += 3)
    if (vertices.has(idx[k]) && vertices.has(idx[k + 1]) && vertices.has(idx[k + 2]))
      faces.push(new T.Triangle(vertices.get(idx[k]), vertices.get(idx[k + 1]), vertices.get(idx[k + 2])));
  return { points: [...vertices.values()], faces };
}

const V = () => new T.Vector3();
const { loadNativeModel } = await local("test/helpers/coastal-native-avatar.mjs");
const { scene: bird } = await loadNativeModel("BrandtsCormorant.glb");
let mesh;
bird.traverse((m) => {
  if (m.isSkinnedMesh && m.geometry.attributes.position.count === 2568) mesh = m;
});
function sole(i, p, s) {
  bird.position.fromArray(p.origin);
  bird.rotation.set(0, Math.PI + [-0.3, 0.45, 0.2, -0.5][i], 0);
  bird.scale.setScalar(1.3);
  bird.updateMatrixWorld(true);
  mesh.skeleton.update();
  const rim = edgesOf(cap(s)).filter((e) => e.fs.length === 1);
  const points = ["L", "R"].flatMap((side) => component(mesh, "Foot" + side).points);
  const rimDistances = points.map((a) =>
    Math.min(
      ...rim.map((e) =>
        new T.Line3(e.a.point, e.b.point)
          .closestPointToPoint(a.clone().setY(s.box.max.y), true, new T.Vector3())
          .distanceTo(a.clone().setY(s.box.max.y))
      )
    )
  );
  const capHit = points.map((a) =>
    cap(s)
      .filter((f) =>
        new T.Ray(a.clone().setY(s.box.max.y + 0.1), new T.Vector3(0, -1, 0)).intersectTriangle(f.tri.a, f.tri.b, f.tri.c, false, new T.Vector3())
      )
      .map((f) => f.id)
  );
  const outside = capHit.filter((ns) => !ns.length).length;
  const radius = Math.max(...points.map((a) => Math.hypot(a.x - p.origin[0], a.z - p.origin[2])));
  assert.equal(outside, 0);
  return {
    toeFaces: Object.keys(counts(capHit.flat())).map(Number),
    minToeRimMm: +(1000 * Math.min(...rimDistances)).toFixed(2),
  };
}
const report = [];
for (const s of rocks) {
  const edges = edgesOf(s.fs),
    rim = edgesOf(cap(s)).filter((e) => e.fs.length === 1);
  const stand = (f) => f.normal.y >= 0.63,
    top = s.fs.filter(stand),
    fixed = s.vs.filter((v) => v.faces.some(stand));
  const movable = s.vs.filter((v) => !fixed.includes(v));
  const waist = movable.filter((v) => v.point.y === Math.max(...movable.map((v) => v.point.y)));
  const open = edges.filter((e) => e.fs.length !== 2).length;
  assert.equal(open, 0);
  assert.equal(top.length, 20);
  assert.equal(fixed.length, 16);
  assert.equal(waist.length, 10);
  const anchors = samples.flatMap(({ patch: p, island }, i) => (island === s ? [{ id: p.id, ...sole(i, p, s) }] : []));
  const parts = meshes
    .map((m, q) => {
      const ids = (vs) => ranges(vs.flatMap((v) => v.links.filter((a) => a[0] === q).map((a) => a[1])));
      const faces = (fs) => ranges(fs.filter((f) => f.q === q).map((f) => f.id));
      if (!faces(s.fs)) return null;
      return {
        material: m.material.name,
        vertices: ids(s.vs),
        faces: faces(s.fs),
        capFaces: faces(cap(s)),
        upperFaces: faces(top),
        lockedVertices: ids(fixed),
        waistVertices: ids(waist),
      };
    })
    .filter(Boolean);
  report.push({
    anchors,
    bounds: [fmt(s.box.min), fmt(s.box.max)],
    waistY: +waist[0].point.y.toFixed(6),
    weldedVertices: s.vs.length,
    edges: edges.length,
    faces: s.fs.length,
    openEdges: open,
    splitEdges: edges.filter((e) => e.fs[0].q !== e.fs[1].q).length,
    parts,
  });
}
console.log(JSON.stringify(report, null, 2));
