import { ShapeUtils, Vector2 } from "../three.module.min.js";

// In the December mainland export a strip at the north cap folds back through
// its closing quad. Join the cliff profile and the two inland corners as
// one polygon, keeping every boundary vertex and the same number of faces.
export function settleNorthCap(root) {
  let repaired = false;
  root.traverse((object) => {
    if (!object.isMesh || object.material?.name !== "golden coastal sandstone") return;
    const {
      index,
      attributes: { position },
    } = object.geometry;
    if (index?.count !== 46303 * 3 || position.count !== 26751) return;
    const ids = index.array;
    // These triangle ranges are specific to the decoded coast.glb. Check the
    // complete join before writing, so a changed export can pass untouched.
    const first = 1039 * 3,
      last = 1118 * 3,
      join = 1198 * 3;
    const profile = [...new Set(ids.subarray(first, last))].sort((a, b) => position.getY(a) - position.getY(b));
    if (profile.length !== 81 || profile.some((id, i) => position.getX(id) !== 76 || (i && position.getY(id) <= position.getY(profile[i - 1]))))
      return;
    const same = (a, b) => position.getX(a) === position.getX(b) && position.getY(a) === position.getY(b) && position.getZ(a) === position.getZ(b);
    if (!same(ids[join], profile[0]) || !same(ids[join + 1], profile.at(-1))) return;
    const bottom = ids[join + 2],
      top = ids[join + 4];
    if (
      ids[join + 3] !== ids[join + 1] ||
      ids[join + 5] !== bottom ||
      position.getX(top) !== 76 ||
      position.getX(bottom) !== 76 ||
      position.getY(bottom) !== position.getY(profile[0]) ||
      position.getY(top) !== position.getY(profile.at(-1)) ||
      profile.some((id) => position.getZ(id) >= Math.min(position.getZ(top), position.getZ(bottom)))
    )
      return;
    const area = (a, b, c) =>
      (position.getY(b) - position.getY(a)) * (position.getZ(c) - position.getZ(a)) -
      (position.getY(c) - position.getY(a)) * (position.getZ(b) - position.getZ(a));
    let folded = false;
    for (let i = first; i < last; i += 3) if (area(ids[i], ids[i + 1], ids[i + 2]) < 0) folded = true;
    if (!folded) return;
    profile.push(top, bottom);
    const outline = profile.map((id) => new Vector2(position.getY(id), position.getZ(id)));
    const faces = ShapeUtils.triangulateShape(outline, []);
    if (faces.length !== 81 || faces.some(([a, b, c]) => area(profile[a], profile[b], profile[c]) <= 0)) return;
    const next = faces.flat().map((id) => profile[id]);
    ids.set(next.slice(0, last - first), first);
    ids.set(next.slice(last - first), join);
    index.needsUpdate = true;
    repaired = true;
  });
  return repaired;
}

// The two sandstone primitives in coast.glb use the same Draco grid in x
// and y. The z samples are about half a step apart. A crack between them exposes
// the next rock behind it, which Pencil traces as a row of tiny crosses.
export function joinShoreStones(root) {
  let rock, bluff;
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (o.material?.name === "golden coastal sandstone") rock = o.geometry;
    if (o.material?.name === "La Jolla bluff sandstone") bluff = o.geometry;
  });
  const a = rock?.attributes.position,
    b = bluff?.attributes.position;
  if (a?.count !== 26751 || b?.count !== 34005 || rock.index?.count !== 46303 * 3 || bluff.index?.count !== 64065 * 3) return 0;
  // Only the toe of the cliff has unambiguous pairs. Index the smaller
  // set by elevation and station. Several depths can share a column.
  // A short chain per bucket keeps the search local. Zero means no entry.
  const columns = new Uint16Array(16384);
  const next = new Uint16Array(b.count);
  const key = (p, i) => (Math.round(p.getX(i) * 256) * 31 + Math.round(p.getY(i) * 256)) & (columns.length - 1);
  for (let j = 0; j < b.count; j++) {
    if (b.getY(j) >= -5.7) continue;
    const k = key(b, j);
    next[j] = columns[k];
    columns[k] = j + 1;
  }
  const match = new Uint16Array(b.count);
  let count = 0;
  for (let i = 0; i < a.count; i++) {
    if (a.getY(i) >= -5.7) continue;
    for (let j = columns[key(a, i)] - 1; j >= 0; j = next[j] - 1) {
      if (a.getX(i) !== b.getX(j) || a.getY(i) !== b.getY(j)) continue;
      const z = a.getZ(i),
        gap = Math.abs(b.getZ(j) - z);
      if (gap < 0.00328 || gap > 0.00356) continue;
      if (!match[j]) count++;
      else if (a.getZ(match[j] - 1) !== z) return 0;
      match[j] = i + 1;
    }
  }
  // Validate the whole seam, including duplicate vertices, before writing.
  if (count !== 1783) return 0;
  for (let j = 0; j < b.count; j++) if (match[j]) b.setZ(j, a.getZ(match[j] - 1));
  b.needsUpdate = true;
  if (bluff.boundingBox) bluff.computeBoundingBox();
  if (bluff.boundingSphere) bluff.computeBoundingSphere();
  return count;
}

// Draco stores the two beach materials on different grids in y and z.
// Match only the 252 shared samples and keep the dry side fixed.
export function joinBeachSand(root) {
  let dry, wet;
  root.traverse((o) => {
    if (o.material?.name === "dry beach sand") dry = o.geometry;
    if (o.material?.name === "wet tideline sand") wet = o.geometry;
  });
  const a = dry?.attributes.position,
    b = wet?.attributes.position;
  if (a?.count !== 3117 || b?.count !== 6360 || dry.index?.count !== 5732 * 3 || wet.index?.count !== 12188 * 3) return 0;
  const columns = new Map(),
    pairs = new Map();
  for (let i = 0; i < a.count; i++) {
    if (a.getY(i) > -7.08) continue;
    const x = a.getX(i);
    if (!columns.has(x)) columns.set(x, []);
    columns.get(x).push(i);
  }
  for (let j = 0; j < b.count; j++) {
    if (b.getY(j) < -7.18) continue;
    const lane = columns.get(b.getX(j));
    if (!lane) continue;
    for (const i of lane) {
      const y = a.getY(i) - b.getY(j),
        z = a.getZ(i) - b.getZ(j);
      const gap = y * y + z * z;
      if (gap < 0.0019 ** 2 || gap > 0.0083 ** 2) continue;
      if (pairs.has(j)) return 0;
      pairs.set(j, i);
    }
  }
  if (pairs.size !== 252 || new Set(pairs.values()).size !== 252) return 0;
  for (const [j, i] of pairs) {
    b.setY(j, a.getY(i));
    b.setZ(j, a.getZ(i));
  }
  b.needsUpdate = true;
  if (wet.boundingBox) wet.computeBoundingBox();
  if (wet.boundingSphere) wet.computeBoundingSphere();
  return pairs.size;
}

// The exported downward-facing closures span the pool mouths. Sink the
// outside foot and its attached cap below the bowl, keeping the rim, floor,
// glass planes, beach, and every original triangle.
export function seatTidePools(root) {
  let g;
  root.traverse((o) => {
    if (o.isMesh && o.material?.name === "golden coastal sandstone" && o.geometry.attributes.position.count === 26751) g = o.geometry;
  });
  const p = g?.attributes.position;
  if (p?.count !== 26751 || g.index?.count !== 46303 * 3) return 0;
  // First face and vertex, old and new base, then the outer ellipse from
  // coastal_section.py. Its two radial waves vary by up to 10.5% before export.
  const caps = [
    [687, 688, -6.7114, -6.85, -11.8, -15.1826, 1.15, 0.72],
    [22002, 13183, -6.8755, -7.01, 8.7, -8.5339, 1.5, 0.83],
  ];
  for (const [face, start, y, , x, z, rx, rz] of caps) {
    const seen = new Set();
    for (let k = face * 3; k < (face + 62) * 3; k++) {
      const i = g.index.array[k];
      if (i < start || i >= start + 64 || !(Math.abs(p.getY(i) - y) <= 0.0002)) return 0;
      const radius = Math.hypot((p.getX(i) - x) / rx, (p.getZ(i) - z) / rz);
      if (!(radius > 0.89 && radius < 1.11)) return 0;
      seen.add(i);
    }
    if (seen.size !== 64) return 0;
  }
  for (const [, start, , base] of caps) for (let j = 0; j < 64; j++) p.setY(start + j, base);
  p.needsUpdate = true;
  return 128;
}
