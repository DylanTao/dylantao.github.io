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

// The coast was simplified by material. Both sides of a crest still share
// positions after joinShoreStones, but most of the inner wall is in the
// bluff mesh. Follow that wall with water, including the lobes beyond the
// original ellipse. Keep the bottom and the outside footprint where they are.
export function fitPoolRims(root, pools) {
  let water, rock, bluff;
  root.traverse((o) => {
    if (o.material?.name === "tide pool sea glass") water = o;
    if (o.material?.name === "golden coastal sandstone") rock = o.geometry.attributes.position;
    if (o.material?.name === "La Jolla bluff sandstone") bluff = o.geometry.attributes.position;
  });
  const g = water?.geometry,
    p = g?.attributes.position;
  if (pools?.length !== 2 || p?.count !== 128 || g.index?.count !== 372 || rock?.count !== 26751 || bluff?.count !== 34005) return false;
  const vertices = [],
    triangles = [],
    crests = [];
  for (const [
    l,
    {
      center: [x, y, z],
      radii: [a, b],
    },
  ] of pools.entries()) {
    const ring = [],
      ids = [];
    for (let i = 0; i < p.count; i++) {
      if (Math.abs(p.getY(i) - y) > 0.001) continue;
      const u = (p.getX(i) - x) / a,
        v = (p.getZ(i) - z) / b;
      if (!(Math.abs(Math.hypot(u, v) - 1) < 0.002)) return false;
      const j = (Math.round((Math.atan2(-v, u) * 32) / Math.PI) + 64) % 64;
      if (ids[j] !== undefined) return false;
      // coastal_section.py builds the water at .77 of the outer radius. Slip
      // its edge under the stone, between the inner and outer slopes.
      const angle = (j * Math.PI) / 32;
      const r = (0.814 / 0.77) * (1 + 0.07 * Math.sin(5 * angle + l) + 0.035 * Math.sin(9 * angle));
      ids[j] = i;
      ring[j] = vertices[i] = new Vector2(x + a * r * Math.cos(angle), z - b * r * Math.sin(angle));
    }
    if (ids.length !== 64 || ids.includes(undefined)) return false;
    const faces = ShapeUtils.triangulateShape(ring, []);
    if (faces.length !== 62) return false;
    for (const [i, j, k] of faces) triangles.push(ids[k], ids[j], ids[i]);

    // A low notch on the seaward side of each pool. Apply the same
    // change to both copies of each vertex, above the waterline.
    for (const [attr, first, last] of [
      [rock, l ? 13247 : 752, l ? 13374 : 815],
      [bluff, l ? 16 : 144, l ? 141 : 269],
    ]) {
      const start = crests.length;
      for (let i = first; i <= last; i++) {
        const u = (attr.getX(i) - x) / a,
          v = (attr.getZ(i) - z) / b;
        const r = Math.hypot(u, v);
        if (Math.abs(attr.getY(i) - y - 0.112) > 0.004 || r < 0.96 || r > 1.2) continue;
        const t = Math.atan2(-v, u);
        const h = 0.094 - 0.028 * Math.sin(t) + 0.016 * Math.sin(t * 4 + l) + 0.012 * Math.cos(t * 9 - 1) + 0.006 * Math.sin(t * 13);
        crests.push([attr, i, y + h]);
      }
      if (crests.length !== start + 64) return false;
    }
  }
  for (const [a, i, h] of crests) a.setY(i, h);
  for (const [i, v] of vertices.entries()) p.setXYZ(i, v.x, p.getY(i), v.y);
  g.index.array.set(triangles);
  rock.needsUpdate = bluff.needsUpdate = p.needsUpdate = g.index.needsUpdate = true;
  g.computeBoundingBox();
  g.computeBoundingSphere();
  // A shallow pool has a real floor. The transparent film cannot support feet.
  water.userData.walk = "through";
  return true;
}

// The current shell stops short of the bank at the seaward jamb and
// leaves daylight between the bevel and the spring of the beach arch.
// Match the revised lower_gallery in bin/refine_coastal_cliff_passage.py.
export function seatShorePortal(shell) {
  const mesh = shell.getObjectByName("core_passage_finish_shore_portal__golden_coastal_sandstone");
  if (mesh?.material?.name !== "golden coastal sandstone") return false;
  const g = mesh.geometry,
    p = g.attributes.position;
  if (g.index?.count !== 1896 || p?.count !== 969) return false;
  // The first two sets of 216 vertices are the uprights. Check every end
  // before touching anything. A new export already has the longer stone.
  const rear = [],
    top = [];
  for (let i = 0; i < 432; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const side = i < 216 ? -1 : 1;
    const offset = side * (z + 12.96);
    if (offset < 0.622 || offset > 0.786) return false;
    if (x >= -11.941 && x <= -11.911) {
      if (side < 0) rear.push(i);
    } else if (x < -11.299 || x > -11.269) return false;
    if (y >= -4.716 && y <= -4.686) top.push(i);
    else if (y < -6.771 || y > -6.741) return false;
  }
  if (rear.length !== 108 || top.length !== 216) return false;
  // The parallel bevels move intact, so their existing normals still apply.
  for (const i of rear) p.setX(i, p.getX(i) - 0.69);
  for (const i of top) p.setY(i, p.getY(i) + 0.065);
  p.needsUpdate = true;
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return true;
}
