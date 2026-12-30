import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const local = (f) => import(pathToFileURL(resolve(f)));
const { loadNativeModel, THREE: T } = await local("test/helpers/coastal-native-avatar.mjs");
const { nativeGeometry } = await local("test/helpers/coastal-native-geometry.mjs");
const module = (name) => local("assets/js/home-scene/" + name + ".mjs");
const { settleNorthCap, joinShoreStones, joinBeachSand, seatTidePools, fitPoolRims } = await module("north-cap");
const { createWildlife } = await module("wildlife");
const { createGroundPatch } = await module("wildlife-ground-contact");
const cfg = JSON.parse(readFileSync("assets/models/home/manifest.json")),
  perches = JSON.parse(readFileSync("assets/models/home/wildlife-perch-support.json"));
const species = ["BrushRabbit", "CaliforniaSeaLion", "HarborSeal", "Raccoon", "WesternGull", "Sandpiper", "BrownPelican", "BrandtsCormorant"];
const masters = await Promise.all(species.map((s) => loadNativeModel(s + ".glb")));
const coast = await nativeGeometry(cfg.coast),
  shell = await nativeGeometry(cfg.shell);
settleNorthCap(coast);
joinShoreStones(coast);
joinBeachSand(coast);
seatTidePools(coast);
assert.ok(fitPoolRims(coast, cfg.terrain.tidePools));
const scene = new T.Group();
const animals = createWildlife(scene, cfg, {
  createModelLoader: () => ({
    loader: {
      loadAsync: async (url) => masters[species.indexOf(url.split("/").at(-1).replace(".glb", ""))],
    },
    decoder: { dispose() {} },
  }),
  loadPerchSupport: async () => perches,
});
for (let i = 0; i < 100 && !animals.evidence().modelsReady; i++) await new Promise(setImmediate);
assert.ok(animals.evidence().modelsReady);
animals.captureGround([shell, coast]);
const pose = (t, name = "noon") => {
  animals.update(t, name, { force: true });
  scene.updateMatrixWorld(true);
  scene.traverse((m) => m.skeleton?.update());
};
pose(0);
const groups = {};
scene.traverse((m) => {
  const id = m.userData.action?.id;
  if (!m.isSkinnedMesh || !id) return;
  let anchor = m;
  while (anchor.parent && anchor.parent.name !== "Coastal neighbours") anchor = anchor.parent;
  const g = (groups[id] ??= { anchor, meshes: [] });
  g.meshes.push(m);
});
const V = () => new T.Vector3();
const mm = (v) => +(v * 1000).toFixed(2);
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

// The perched cormorants, gulls and resident mammals use the same production update() call.
const ground = createGroundPatch([...cfg.terrain.habitats.seal.path, ...cfg.terrain.habitats.seaLion.path], 3, 0.0875);
ground.capture([coast, shell]);
const { gullSchedule } = await module("wildlife-neighbor-motion");
const surfaces = perches.patches.map((p) => region([coast, shell], p.origin));
const emit = (...args) => console.log(args.join(","));
emit("seconds", "animal", "state", "side", "minimumMm", "ankleCrossings", "ankleSpanMm", "legAboveRockMm", "skinVerticesWithin5mm");
for (const t of [0, 8, 14.4167, 28, 32, 48, 64, 88, 120]) {
  pose(t);
  for (const [id, g] of Object.entries(groups)) {
    if (id.startsWith("cormorant-")) {
      const patch = surfaces[4 + Number(id.at(-1))];
      for (const side of ["L", "R"]) {
        const mesh = g.meshes.find((m) => m.geometry.attributes.position.count === 2568);
        const r = inspectAnkle(mesh, side, (x, z) => patch(x, z).height);
        emit(t, id, g.anchor.userData.state, side, mm(r.sole[0]), r.hits, mm(r.contactSpan), mm(r.legFloor), "");
        assert.ok(r.hits >= 3 && r.contactSpan > 0.001 && r.legFloor > 0.001);
        assert.ok(Math.abs(r.sole[0]) < 0.002 && Math.abs(r.sole[1]) < 0.002);
      }
    } else if (/^(seaLion|seal)-/.test(id)) {
      const tot = [];
      for (const m of g.meshes) {
        for (let i = 0; i < m.geometry.attributes.position.count; i++) {
          const v = m.getVertexPosition(i, V()).applyMatrix4(m.matrixWorld);
          const d = v.y - (ground.sample(v.x, v.z, v.y + 0.5)?.height ?? -Infinity);
          tot.push(d);
        }
      }
      const low = Math.min(...tot),
        near = tot.filter((d) => d < 0.005).length;
      emit(t, id, g.anchor.userData.state, "", mm(low), "", "", "", near);
      assert.ok(Math.abs(low) < 0.002 && near > 0);
    }
  }
}
// The toes overhang the balcony. Check the faces where they actually sit over the rail.
function profile(fs, hit, n = 60) {
  const p = new T.Vector3(),
    gaps = [];
  for (let { a, b, c } of fs)
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= n - i; j++) {
        p.copy(a)
          .multiplyScalar(i / n)
          .addScaledVector(b, j / n)
          .addScaledVector(c, 1 - (i + j) / n);
        const dist = p.y - hit(p.x, p.z).height;
        if (Number.isFinite(dist)) gaps.push(dist);
      }
  return Math.min(...gaps);
}
for (let i = 0; i < 5; i++)
  for (let k = 1; k < 4; k++) {
    const { perchStart, perchEnd } = gullSchedule(k * 90 + 1 - i * 19, i);
    const t = (perchStart + perchEnd) / 2;
    pose(t);
    const id = i === 4 ? "balcony-gull-0" : "gull-" + i,
      g = groups[id];
    const hit = surfaces[i === 4 ? 3 : i % 3];
    for (let side of ["L", "R"]) {
      const foot = g.meshes.map((m) => piece(m, "Foot" + side)).find((f) => f.points.length);
      const gap = profile(foot.faces, hit, i === 4 ? 60 : 15);
      emit(+t.toFixed(3), id, g.anchor.userData.state, side, mm(gap), "", "", "", "");
      assert.ok(Math.abs(gap) < 0.002);
    }
  }
