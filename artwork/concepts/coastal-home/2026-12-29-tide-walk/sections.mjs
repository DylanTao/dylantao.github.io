import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { readFileSync } from "node:fs";
const local = (f) => import(pathToFileURL(resolve(f)));
const { nativeGeometry } = await local("test/helpers/coastal-native-geometry.mjs");
const THREE = await local("assets/js/three.module.min.js");
const { settleNorthCap, joinShoreStones, joinBeachSand, seatTidePools } = await local("assets/js/home-scene/north-cap.mjs");
const cfg = JSON.parse(readFileSync("assets/models/home/manifest.json"));
const coast = await nativeGeometry("coast.glb");
settleNorthCap(coast);
joinShoreStones(coast);
joinBeachSand(coast);
seatTidePools(coast);
coast.updateMatrixWorld(true);
let g, water, sand;
coast.traverse((o) => {
  if (o.material?.name === "golden coastal sandstone") g = o.geometry;
  if (o.material?.name === "tide pool sea glass") water = o.geometry;
  if (o.material?.name === "dry beach sand") sand = o.geometry;
});
const { fitPoolRims } = await local("assets/js/home-scene/north-cap.mjs");
function assess() {
  for (const [
    l,
    {
      center: [x, y, z],
      radii: [a, b],
    },
  ] of cfg.terrain.tidePools.entries()) {
    const ray = new THREE.Raycaster(),
      d = new THREE.Vector3(),
      o = new THREE.Vector3(x, water.attributes.position.getY(l ? 0 : 64), z);
    const inner = [],
      outer = [],
      glass = [],
      down = new THREE.Vector3(0, -1, 0),
      tri = new THREE.Triangle();
    coast.traverse((obj) => {
      if (!obj.isMesh) return;
      const h = obj.geometry,
        p = h.attributes.position,
        ind = h.index?.array;
      if (!ind) return;
      for (let i = 0; i < ind.length; i += 3) {
        let k = ind[i];
        if (Math.abs(p.getX(k) - x) > a * 1.55 || Math.abs(p.getY(k) - y) > 0.2 || Math.abs(p.getZ(k) - z) > b * 1.55) continue;
        const t = new THREE.Triangle().setFromAttributeAndIndices(p, k, ind[i + 1], ind[i + 2]);
        if (h === water) {
          glass.push(t);
          continue;
        }
        if (t.a.y < y + 0.012 && t.b.y < y + 0.012 && t.c.y < y + 0.012) continue;
        if (
          [t.a, t.b, t.c].some((q) => {
            const r = Math.hypot((q.x - x) / a, (q.z - z) / b);
            return (
              q.y - y > 0.18 ||
              (q.y > y && !(r > 0.965 && r < 1.2)) ||
              (q.y < y && Math.min(Math.abs(q.y - y + 0.076), Math.abs(q.y - y + 0.12)) > 0.0025)
            );
          })
        )
          continue;
        if (![t.a, t.b, t.c].some((q) => q.y < y - 0.069)) continue;
        ([t.a, t.b, t.c].some((q) => q.y < y - 0.11) ? outer : inner).push(t);
      }
    });
    let bad = 0,
      excess = 0,
      miss = 0,
      gap = 0,
      outside = 0;
    const hit = new THREE.Vector3();
    for (let j = 0; j < 512; j++) {
      const t = (j * Math.PI) / 256;
      d.set(a * Math.cos(t), 0, -b * Math.sin(t)).normalize();
      function radius(tris) {
        ray.ray.set(o, d);
        for (const tri of tris) if (ray.ray.intersectTriangle(tri.a, tri.b, tri.c, false, hit)) return hit.distanceTo(o);
      }
      const ri = radius(inner),
        ro = radius(outer);
      if (!ri || !ro) {
        miss++;
        continue;
      }
      function dist(r) {
        const spot = o.clone().addScaledVector(d, r);
        spot.y += 1;
        ray.ray.set(spot, down);
        return glass.some((tri) => ray.ray.intersectTriangle(tri.a, tri.b, tri.c, true, hit));
      }
      let lo = 0,
        hi = 1.55;
      for (let k = 0; k < 16; k++) {
        const m = (lo + hi) / 2;
        if (dist(m)) lo = m;
        else hi = m;
      }
      if (lo < ri) {
        bad++;
      }
      if (lo > ro) excess++;
      gap = Math.max(gap, ri - lo);
      outside = Math.max(outside, lo - ro);
    }
    console.log(l, { inner: inner.length, outer: outer.length, glass: glass.length, bad, excess, miss, gap, outside });
  }
}
assess();
console.log(fitPoolRims(coast, cfg.terrain.tidePools));
assess();
