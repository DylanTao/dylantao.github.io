function piece(mesh, name) {
  const { skinIndex, skinWeight } = mesh.geometry.attributes;
  const points = new Map(),
    faces = [],
    indices = mesh.geometry.index.array;
  for (let i = 0; i < skinIndex.count; i++) {
    if (mesh.skeleton.bones[skinIndex.getX(i)].name !== name) continue;
    assert.ok(skinWeight.getX(i) > 0.999);
    points.set(i, mesh.getVertexPosition(i, new T.Vector3()).applyMatrix4(mesh.matrixWorld));
  }
  for (let i = 0; i < indices.length; i += 3) {
    const a = points.get(indices[i]),
      b = points.get(indices[i + 1]),
      c = points.get(indices[i + 2]);
    if (a && b && c) faces.push(new T.Triangle(a, b, c));
  }
  return { points: [...points.values()], faces };
}
// Intersections on the surfaces themselves, including contacts that miss the vertices.
function crossings(a, b) {
  const ray = new T.Ray(),
    hit = new T.Vector3(),
    hits = [];
  for (const { a: i, b: j, c: k } of a.faces)
    for (const [from, to] of [
      [i, j],
      [j, k],
      [k, i],
    ]) {
      ray.origin.copy(from);
      ray.direction.subVectors(to, from).normalize();
      for (const tri of b.faces) {
        if (!ray.intersectTriangle(tri.a, tri.b, tri.c, false, hit)) continue;
        if (hit.distanceToSquared(from) > to.distanceToSquared(from) + 1e-13) continue;
        if (hits.every((h) => h.distanceToSquared(hit) > 1e-12)) hits.push(hit.clone());
      }
    }
  return hits;
}
function inspectAnkle(mesh, side, support) {
  const leg = piece(mesh, "Leg" + side),
    foot = piece(mesh, "Foot" + side);
  assert.equal(foot.points.length, 6);
  assert.equal(foot.faces.length, 8);
  assert.equal(leg.faces.length, 168);
  const hits = crossings(leg, foot).concat(crossings(foot, leg));
  const sample = (points) => points.map((p) => p.y - support(p.x, p.z));
  const sole = sample(foot.points).sort((a, b) => a - b);
  const legFloor = Math.min(...sample(leg.points));
  const closest = Math.min(...leg.points.flatMap((p) => foot.faces.map((t) => t.closestPointToPoint(p, new T.Vector3()).distanceTo(p))));
  return {
    sole,
    legFloor,
    closest,
    hits: hits.length,
    contactSpan: hits.length ? Math.max(...hits.flatMap((p) => hits.map((q) => p.distanceTo(q)))) : 0,
  };
}
const V = () => new T.Vector3();
function region(roots, p, range = 0.43) {
  const tris = [],
    box = new T.Box3(),
    area = new T.Box3().setFromCenterAndSize(new T.Vector3(...p), new T.Vector3(range * 2, range * 2, range * 2));
  for (const root of roots)
    root.traverseVisible((m) => {
      if (!m.isMesh || m.material.transparent || m.userData.shadowOnly || !area.intersectsBox(new T.Box3().setFromObject(m))) return;
      const { position } = m.geometry.attributes,
        ids = m.geometry.index.array;
      const points = Array.from({ length: position.count }, (_, i) => V().fromBufferAttribute(position, i).applyMatrix4(m.matrixWorld));
      for (let j = 0; j < ids.length; j += 3) {
        const a = points[ids[j]],
          b = points[ids[j + 1]],
          c = points[ids[j + 2]];
        if (box.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c).intersectsBox(area)) tris.push([a, b, c, m.material.name]);
      }
    });
  const ray = new T.Ray(V(), new T.Vector3(0, -1, 0)),
    hit = V();
  return (x, z) => {
    let top = -Infinity,
      material;
    ray.origin.set(x, p[1] + range, z);
    for (let [a, b, c, name] of tris) {
      if (ray.intersectTriangle(a, b, c, false, hit) && hit.y > top) {
        top = hit.y;
        material = name;
      }
    }
    return { height: top, material };
  };
}
// Standalone CPU regression from the repository root. Arguments dx dy dz [absolute Y scale] in bone coordinates.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const local = (f) => import(pathToFileURL(resolve(f)));
const { loadNativeModel, THREE: T } = await local("test/helpers/coastal-native-avatar.mjs");
const { nativeGeometry } = await local("test/helpers/coastal-native-geometry.mjs");
const module = (name) => local("assets/js/home-scene/" + name + ".mjs");
const { settleNorthCap, joinShoreStones, joinBeachSand, seatTidePools, fitPoolRims } = await module("north-cap");
const { perchSurface } = await module("wildlife-perch-contact");
const cfg = JSON.parse(readFileSync("assets/models/home/manifest.json")),
  perches = JSON.parse(readFileSync("assets/models/home/wildlife-perch-support.json"));
const coast = await nativeGeometry(cfg.coast);
settleNorthCap(coast);
joinShoreStones(coast);
joinBeachSand(coast);
seatTidePools(coast);
assert.ok(fitPoolRims(coast, cfg.terrain.tidePools));
const { scene: bird } = await loadNativeModel("BrandtsCormorant.glb");
let mesh;
bird.traverse((m) => {
  if (m.isSkinnedMesh && m.geometry.attributes.position.count === 2568) mesh = m;
});
const bones = Object.fromEntries(mesh.skeleton.bones.map((b) => [b.name, b]));
const args = process.argv.slice(2).map(Number);
const [dx = 0, dy = -0.002, dz = 0.006, scale] = args;
const down = new T.Vector3(0, -1, 0);
const mm = (v) => +(v * 1000).toFixed(3);
const rest = Object.fromEntries(["FootL", "FootR", "LegL", "LegR"].map((n) => [n, bones[n].position.clone()]));
console.log("rock,side,mode,scale,contacts,spanMm,nearestLegVertexMm,minLegHeightMm,sole0,sole1,sole2,sole3,sole4,sole5");
const patches = perches.patches.filter((p) => p.kind === "rock");
assert.equal(patches.length, 4);
for (const [i, p] of patches.entries()) {
  bird.position.fromArray(p.origin);
  bird.rotation.set(0, Math.PI + [-0.3, 0.45, 0.2, -0.5][i], 0);
  bird.scale.setScalar(1.3);
  bird.updateMatrixWorld(true);
  const sample = region([coast], p.origin);
  const height = (x, z) => sample(x, z).height;
  for (const side of ["L", "R"]) {
    const leg = bones["Leg" + side],
      foot = bones["Foot" + side];
    const pt = bird.localToWorld(rest[foot.name].clone());
    const lift = (perchSurface(p, pt.x, pt.z).height - p.origin[1]) / bird.scale.x;
    leg.position.copy(rest[leg.name]);
    leg.position.y += lift;
    foot.position.copy(rest[foot.name]);
    foot.position.y += lift;
    let original;
    for (const mode of ["original", "aimed"]) {
      leg.quaternion.identity();
      leg.scale.set(1, 1, 1);
      if (mode === "aimed") {
        const toward = foot.position
          .clone()
          .add(new T.Vector3(dx, dy, dz))
          .sub(leg.position);
        leg.scale.y = scale ?? toward.length() / 0.108;
        leg.quaternion.setFromUnitVectors(down, toward.normalize());
      }
      bird.updateMatrixWorld(true);
      mesh.skeleton.update();
      const r = inspectAnkle(mesh, side, height);
      console.log([i, side, mode, +leg.scale.y.toFixed(6), r.hits, mm(r.contactSpan), mm(r.closest), mm(r.legFloor), ...r.sole.map(mm)].join(","));
      assert.ok(Math.abs(r.sole[0]) < 0.002 && Math.abs(r.sole[1]) < 0.002);
      if (mode === "original") {
        assert.equal(r.hits, 0);
        original = r;
      } else {
        assert.deepEqual(r.sole, original.sole);
        assert.ok(r.hits >= 3 && r.contactSpan > 0.001, "leg stops short of the web");
        assert.ok(r.legFloor > 0.001, "leg touches rock");
      }
    }
  }
}
