import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const local = (f) => import(pathToFileURL(resolve(f)));
const { nativeHouseGeometry } = await local("test/helpers/coastal-native-geometry.mjs");
const scene = (p) => local("assets/js/home-scene/" + p + ".mjs");
const { WATER_BLOCK, walkKind, surfaceId, createWalkField } = await scene("colliders");
const { settleNorthCap, joinShoreStones, joinBeachSand, seatTidePools } = await scene("north-cap");
const { walkFieldBounds } = await scene("walk-controls");
const cfg = JSON.parse(readFileSync("assets/models/home/manifest.json"));
const files = [cfg.shell, ...cfg.rooms.map((r) => r.file), cfg.coast, cfg.flora, cfg.hinterland?.file].filter(Boolean);
const roots = [];
for (const f of files) {
  const root = await nativeHouseGeometry(f, cfg);
  if (f === cfg.coast) {
    settleNorthCap(root);
    joinShoreStones(root);
    joinBeachSand(root);
    assert.equal(seatTidePools(root), 128);
  }
  root.updateMatrixWorld(true);
  roots.push(root);
}
const bounds = walkFieldBounds(cfg, roots.slice(0, 1 + cfg.rooms.length));
const { fitPoolRims } = await scene("north-cap");
const coast = roots[files.indexOf(cfg.coast)];
function generate() {
  const field = createWalkField(bounds);
  for (const root of roots)
    root.traverse((o) => {
      const kind = walkKind(o, root);
      if (!kind) return;
      field.addGeometry({
        material: surfaceId(o, o.material),
        positions: o.geometry.attributes.position.array,
        index: o.geometry.index?.array || null,
        matrix: o.matrixWorld.elements,
        extrude: kind === "water" ? WATER_BLOCK : 0,
      });
    });
  return field;
}
assert.equal(fitPoolRims(coast, cfg.terrain.tidePools), true);
const field = generate();

const { wearRoosts } = await local(process.argv[2]);
assert.ok(wearRoosts(coast));
const field2 = generate();
const rows = [];
for (let i = 0; i < field.size[0]; i++)
  for (let j = 0; j < field.size[1]; j++) {
    const x = bounds.min[0] + (i + 0.5) * field.cell,
      z = bounds.min[2] + (j + 0.5) * field.cell;
    const before = field.column(x, z),
      after = field2.column(x, z);
    if (JSON.stringify(before) !== JSON.stringify(after))
      rows.push({
        x,
        z,
        before,
        after,
        low: field.floorBelow(x, z, -5),
        high: field2.floorBelow(x, z, -5),
      });
  }
const counts = {
  columns: field.size[0] * field.size[1],
  cell: field.cell,
  changed: rows.length,
  tops: rows.filter((r) => r.low !== r.high).length,
  lost: 0,
  gained: 0,
  moved: 0,
  checked: 0,
};
for (let i = 0; i < field.size[0] * 3; i++)
  for (let j = 0; j < field.size[1] * 3; j++) {
    const x = bounds.min[0] + ((i + 0.5) * field.cell) / 3,
      z = bounds.min[2] + ((j + 0.5) * field.cell) / 3;
    if (Math.abs(x) < 9 || Math.abs(x) > 17 || z < -17 || z > -11) continue;
    const h = field.floorBelow(x, z, -5),
      k = field2.floorBelow(x, z, -5);
    const opts = { reach: 0, tolerance: 0.45 };
    const pt = Number.isFinite(h) && field.findStand(x, z, h, opts),
      qt = Number.isFinite(k) && field2.findStand(x, z, k, opts);
    counts.checked++;
    if (pt && !qt) counts.lost++;
    if (!pt && qt) counts.gained++;
    if (pt && qt && Math.abs(pt.foot - qt.foot) > 0.0001) counts.moved++;
  }
console.log(JSON.stringify(counts, null, 2));
assert.equal(counts.tops + counts.lost + counts.gained + counts.moved, 0);
