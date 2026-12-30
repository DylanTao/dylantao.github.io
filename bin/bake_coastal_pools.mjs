// The shoreline geometry already knows the shape of both pools. Produce a
// millimetre map of the first 78 mm under the two surfaces once at build time.
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { nativeGeometry } from "../test/helpers/coastal-native-geometry.mjs";
import { fitPoolRims, joinBeachSand, joinShoreStones, seatTidePools, settleNorthCap } from "../assets/js/home-scene/north-cap.mjs";

const manifest = JSON.parse(readFileSync(new URL("../assets/models/home/manifest.json", import.meta.url)));
const pools = manifest.terrain.tidePools;
const side = 64;
// The longest fitted lobe reaches 1.169 times the original ellipse.
const extent = 1.18;

// Project the three floor meshes to the horizontal plane. A rock can
// overhang water, so ignore any rock surface above the waterline. The
// continuous sand underneath can emerge through the water. Keep it at
// zero depth there so interpolation cannot leave a dark line in dry sand.

function poolDepths(beds, pools, size, water, sand) {
  const data = new Uint8Array(size * size * 2).fill(255);
  for (const [
    layer,
    {
      center: [x, level, z],
      radii: [a, b],
    },
  ] of pools.entries()) {
    const rx = a * extent,
      rz = b * extent;
    // Draco can shift the plane by a fraction of a millimetre. Sample the actual glass height.
    let y = level;
    if (water) {
      const p = water.attributes.position;
      for (let i = 0; i < p.count; i++)
        if (Math.abs(p.getX(i) - x) <= rx) {
          y = p.getY(i);
          break;
        }
    }
    const sx = size / (2 * rx),
      sz = size / (2 * rz),
      mid = (size - 1) / 2;
    for (const {
      index,
      attributes: { position: p },
    } of beds) {
      if (!index) continue;
      for (let i = 0; i < index.count; i += 3) {
        const a = index.getX(i),
          b = index.getX(i + 1),
          c = index.getX(i + 2);
        const ax = p.getX(a),
          bx = p.getX(b),
          cx = p.getX(c);
        if (Math.min(ax, bx, cx) > x + rx || Math.max(ax, bx, cx) < x - rx) continue;
        const az = p.getZ(a),
          bz = p.getZ(b),
          cz = p.getZ(c);
        if (Math.min(az, bz, cz) > z + rz || Math.max(az, bz, cz) < z - rz) continue;
        const ux = bx - ax,
          uz = bz - az,
          vx = cx - ax,
          vz = cz - az;
        const area = uz * vx - ux * vz;
        if (area <= 0) continue;
        const ay = p.getY(a),
          by = p.getY(b),
          cy = p.getY(c);
        if (p !== sand.attributes.position && Math.min(ay, by, cy) > y) continue;
        const l = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - x) * sx + mid)),
          r = Math.min(size - 1, (Math.max(ax, bx, cx) - x) * sx + mid);
        const lo = Math.max(0, Math.ceil((Math.min(az, bz, cz) - z) * sz + mid)),
          hi = Math.min(size - 1, (Math.max(az, bz, cz) - z) * sz + mid);
        for (let j = lo; j <= hi; j++)
          for (let k = l; k <= r; k++) {
            const dx = x + (k - mid) / sx - ax,
              dz = z + (j - mid) / sz - az;
            const u = (dz * vx - dx * vz) / area,
              v = (dx * uz - dz * ux) / area;
            if (u < 0 || v < 0 || u + v > 1) continue;
            const depth = y - ay - u * (by - ay) - v * (cy - ay);
            if (depth < 0 && p !== sand.attributes.position) continue;
            const id = 2 * (j * size + k) + layer;
            data[id] = Math.min(data[id], 78, Math.max(0, Math.round(1000 * depth)));
          }
      }
    }
  }
  // The expanded square reaches past dry sand into the intertidal
  // strip at one corner. Leave only the unused corners dry. Every texel
  // under the polygon and its full bilinear footprint still needs a bed.
  for (let i = 0; i < data.length; i++) {
    if (data[i] !== 255) continue;
    const px = (i >> 1) % size,
      py = Math.floor(i / (size * 2));
    if (Math.hypot(px + 0.5 - size / 2, py + 0.5 - size / 2) > size / 2 + Math.SQRT2) data[i] = 0;
  }
  if (data.includes(255)) throw Error("Check the sand beneath the tide pools");
  return data;
}

export async function bakeMasks() {
  const coast = await nativeGeometry(manifest.coast);
  settleNorthCap(coast);
  joinShoreStones(coast);
  joinBeachSand(coast);
  if (!seatTidePools(coast) || !fitPoolRims(coast, pools)) throw Error("Check the tide pool rims in the new export");
  let water;
  const beds = new Map();
  coast.traverse((m) => {
    if (m.material?.name === "tide pool sea glass") water = m.geometry;
    if (["dry beach sand", "golden coastal sandstone", "La Jolla bluff sandstone"].includes(m.material?.name)) beds.set(m.material.name, m.geometry);
  });
  if (!water || beds.size !== 3 || pools.length !== 2) throw Error("Check the coastal basins in the new export");
  return poolDepths([...beds.values()], pools, side, water, beds.get("dry beach sand"));
}

export function bedModule(data) {
  // One printable ASCII character per millimetre value (`0` to `~`).
  const rows = Array.from({ length: side }, (_, i) => String.fromCharCode(...data.slice(i * 2 * side, (i + 1) * 2 * side).map((v) => 48 + v)));
  return `// Generated by node bin/bake_coastal_pools.mjs. Two 64 x 64 pools, interleaved.
// Each character minus 48 is a depth in mm, capped at 78 for the shallow film.
export const POOL_EXTENT = ${extent};
export const POOL_BED = [
${rows.map((row) => "  " + JSON.stringify(row) + ",").join("\n")}
].join("");
`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  writeFileSync(new URL("../assets/js/home-scene/pool-bed.mjs", import.meta.url), bedModule(await bakeMasks()));
