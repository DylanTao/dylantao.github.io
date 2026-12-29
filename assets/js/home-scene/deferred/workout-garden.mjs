import * as THREE from "../../three.module.min.js";
export { knitGarden } from "./garden-joint.mjs?v=joint-20261229";
import { fitGymGlazing } from "./gym-glazing.mjs?v=arch-20261229";

const turn = Math.PI * 2;
const dressed = new WeakSet();

function random(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// A repeating field of variation in the cut, from broad swathes to individual tufts.
function field(n, rng) {
  const a = Float32Array.from({ length: n * n }, () => rng() - 0.5);
  const at = (x, y) => a[((y + n) % n) * n + ((x + n) % n)];
  return (u, v) => {
    const x = Math.floor(u * n),
      y = Math.floor(v * n);
    const r = u * n - x,
      s = v * n - y;
    const i = r * r * (3 - 2 * r),
      j = s * s * (3 - 2 * s);
    return ((1 - i) * at(x, y) + i * at(x + 1, y)) * (1 - j) + ((1 - i) * at(x, y + 1) + i * at(x + 1, y + 1)) * j;
  };
}

function tile(owner, pixels, size) {
  const map = new THREE.DataTexture(pixels, size, size);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  owner.addEventListener("dispose", () => map.dispose());
  return map;
}

// The collecting sheet ends 7 mm above a flat plinth. Fold a low return
// around its perimeter using the outlet's bronze, in the same draw. Both
// parts of the model use world metres. Keep the plinth and water intact.
function rim(spout, water) {
  if (!spout || !water) return;
  const g = spout.geometry;
  const { min, max } = new THREE.Box3().setFromBufferAttribute(water.geometry.attributes.position);
  // Millimetres out from the water edge, millimetres above the waterline.
  // The foot enters the stone, the inner face overlaps the water by 2 mm.
  const profile = [
    [9, -8],
    [9, 5],
    [8, 8],
    [5, 10],
    [1, 10],
    [-2, 8],
    [-2, -8],
  ];
  const ring = profile.map(([width, height]) => {
    const w = 0.001 * width;
    const h = max.y + 0.001 * height;
    return [
      new THREE.Vector3(min.x - w, h, min.z - w),
      new THREE.Vector3(min.x - w, h, max.z + w),
      new THREE.Vector3(max.x + w, h, max.z + w),
      new THREE.Vector3(max.x + w, h, min.z - w),
    ];
  });
  const count = g.attributes.position.count;
  const result = new THREE.BufferGeometry();
  const indices = Array.from(g.index.array);
  // Keep the original attribute formats (including the second light set).
  for (const [name, attribute] of Object.entries(g.attributes)) {
    const { array, itemSize, normalized } = attribute;
    const data = new array.constructor((count + 16 * ring.length) * itemSize);
    data.set(array);
    const dst = new THREE.BufferAttribute(data, itemSize, normalized);
    for (let i = count; i < dst.count; i++) dst.copyAt(i, attribute, 0);
    result.setAttribute(name, dst);
  }
  const { position, normal } = result.attributes;
  let next = count;
  const face = new THREE.Triangle();
  const n = new THREE.Vector3();
  for (const [i, row] of ring.entries()) {
    const other = ring[(i + 1) % ring.length];
    for (let j = 0; j < 4; j++) {
      const k = (j + 1) % 4;
      face.set(row[j], row[k], other[k]).getNormal(n);
      indices.push(next, next + 1, next + 2, next, next + 2, next + 3);
      for (const p of [row[j], row[k], other[k], other[j]]) {
        position.setXYZ(next, p.x, p.y, p.z);
        normal.setXYZ(next, n.x, n.y, n.z);
        next++;
      }
    }
  }
  result.setIndex(new THREE.BufferAttribute(new g.index.array.constructor(indices), 1));
  spout.geometry = result;
  g.dispose();
}

function cutGrass(owner) {
  const rng = random(3131);
  const swath = field(5, rng),
    scatter = field(16, rng),
    tuft = field(48, rng);
  const size = 320;
  const bytes = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    let last = 0;
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const u = x / size,
        v = y / size;
      const clump = tuft(u, v);
      const dry = swath(u + 0.006 * clump, v + 0.006 * clump) + scatter(u, v) * 0.6;
      const blade = (rng() - 0.5) * 44;
      const value = 23 * clump + blade + 0.34 * last;
      last = blade;
      bytes[i] = 93 + 29 * dry + value;
      bytes[i + 1] = 114 + 20 * dry + value;
      bytes[i + 2] = 69 + 9 * dry + 0.75 * value;
      bytes[i + 3] = 255;
    }
  }
  const map = tile(owner, bytes, size);
  // The authored UVs repeat every 70 cm. Let individual cuts pool over 2.8 m.
  map.repeat.set(0.25, 0.25);
  return map;
}

// The six boulders in this bed were scattered before the basin went in.
// Four cross the rim. Seat the group in two loose arcs, leaving the other
// two beds and the walkable apron alone. Rows are surveyed centre X/Z,
// new centre X/Z, uniform scale. The gravel surface is at 48 mm.
const rillBed = [
  [10.156, 0.531, 10.002, 0.481, 0.7],
  [10.188, 0.661, 10.126, 0.685, 0.53],
  [10.213, 0.812, 9.91, 0.81, 0.79],
  [10.214, 0.861, 10.133, 0.918, 0.54],
  [9.81, 1.255, 9.834, 1.232, 0.56],
  [9.952, 1.285, 10.001, 1.337, 0.43],
];

function seatStones(stones) {
  const g = stones.geometry,
    p = g.attributes.position;
  // Find each connected stone by its bounds, independent of the order of
  // the vertices in the compressed file. Leave a replacement model alone.
  if (!g.index) return;
  const groups = Array.from({ length: p.count }, (_, i) => new Set([i]));
  const ids = g.index.array;
  for (let i = 0; i < ids.length; i += 3) {
    const group = groups[ids[i]];
    for (let j = i + 1; j < i + 3; j++) {
      const other = groups[ids[j]];
      if (other !== group)
        for (const k of other) {
          group.add(k);
          groups[k] = group;
        }
    }
  }
  const found = new Map(),
    v = new THREE.Vector3();
  for (const group of new Set(groups)) {
    const box = new THREE.Box3();
    for (const i of group) box.expandByPoint(v.fromBufferAttribute(p, i));
    const center = box.getCenter(new THREE.Vector3());
    const row = rillBed.find(([x, z]) => Math.abs(x - center.x) < 0.001 && Math.abs(z - center.z) < 0.001);
    if (row && group.size === 12) found.set(row, { group, center });
  }
  if (found.size !== rillBed.length) return;
  const centers = new Map();
  for (const [[, , x, z, scale], { group, center }] of found) {
    const target = new THREE.Vector3(x, 0.042 + (center.y - 0.048) * scale, z);
    for (const i of group) {
      v.fromBufferAttribute(p, i).sub(center).multiplyScalar(scale).add(target);
      p.setXYZ(i, v.x, v.y, v.z);
      centers.set(i, target);
    }
  }
  // One rounded edge between each pair of native corners softens the
  // silhouette. Interpolate the baked vertex lighting and the smooth normals.
  const attributes = Object.entries(g.attributes),
    data = attributes.map(([, a]) => Array.from(a.array));
  const edges = new Map(),
    triangles = [];
  function midpoint(i, j) {
    const key = Math.min(i, j) * p.count + Math.max(i, j);
    if (edges.has(key)) return edges.get(key);
    const index = p.count + edges.size;
    edges.set(key, index);
    for (const [k, [name, a]] of attributes.entries()) {
      const result = data[k],
        size = a.itemSize;
      const first = result.length;
      for (let d = 0; d < size; d++) result.push((a.array[size * i + d] + a.array[size * j + d]) * 0.5);
      if (name === "position") v.fromArray(result, first).lerp(centers.get(i), -0.115).toArray(result, first);
      if (name === "normal") v.fromArray(result, first).normalize().toArray(result, first);
    }
    return index;
  }
  for (let i = 0; i < ids.length; i += 3) {
    const a = ids[i],
      b = ids[i + 1],
      c = ids[i + 2];
    if (!centers.has(a)) {
      triangles.push(a, b, c);
      continue;
    }
    const ab = midpoint(a, b),
      bc = midpoint(b, c),
      ca = midpoint(c, a);
    triangles.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
  }
  for (const [k, [name, a]] of attributes.entries()) {
    g.setAttribute(name, new THREE.BufferAttribute(new a.array.constructor(data[k]), a.itemSize, a.normalized));
  }
  g.setIndex(triangles);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  // A crown can be clear while one of its longer leaves enters a rock.
  // Keep small local bounds for the two foliage batches during this load.
  return [...found.values()].map(({ group }) => {
    const bounds = new THREE.Box3();
    for (const i of group) bounds.expandByPoint(v.fromBufferAttribute(p, i));
    return bounds.expandByScalar(0.015);
  });
}

// Fine pits and paler mineral grains in the flamed basalt. One tile shared
// by the cut faces and the stones lying in the gravel. Both are metre scale.
async function dressBasalt(root, shellRoot, isDisposed) {
  const blocks = shellRoot?.getObjectByName("core_workout_garden_rill__garden_flamed_basalt");
  const stones = root.getObjectByName("core_workout_garden_river_stones__garden_flamed_basalt");
  // The native finish is shared with the bench. Only touch the rill's
  // per-mesh physical copy. The stones have their own deferred material.
  const basalt = blocks?.userData.styleMaterials?.realistic;
  if (!basalt || !stones || dressed.has(blocks) || basalt.map || stones.material.map) return;
  const rng = random(991);
  const body = field(4, rng),
    patches = field(16, rng),
    pits = field(82, rng);
  const size = 256;
  const bytes = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const u = x / size,
        v = y / size;
      const grain = pits(u, v);
      const tint = body(u, v) + patches(u, v) * 0.6;
      const flake = grain > 0.35 ? 22 : grain < -0.35 ? -15 : 0;
      const shade = 166 + 23 * tint + 21 * grain + 46 * (rng() - 0.5) + flake;
      bytes[i] = Math.min(255, shade + 11 * tint);
      bytes[i + 1] = Math.min(255, shade);
      bytes[i + 2] = Math.min(255, shade - 12 * tint);
      bytes[i + 3] = 255;
    }
  // Don't put both texture generators in the same task. No changes to the
  // live shell or GPU resources before the final disposal check.
  await yieldToPage();
  if (isDisposed()) return;
  const map = tile(basalt, bytes, size);
  // Split only the small, smooth river stones for box projection. Projecting
  // through every face in one direction smears the grain on steep edges.
  const indexed = stones.geometry;
  if (indexed.index) {
    stones.geometry = indexed.toNonIndexed();
    indexed.dispose();
  }
  for (const mesh of [blocks, stones]) {
    const p = mesh.geometry.attributes.position;
    const uv = new Float32Array(p.count * 2);
    const a = new THREE.Vector3(),
      b = new THREE.Vector3(),
      c = new THREE.Vector3();
    const index = mesh.geometry.index;
    for (let i = 0; i < (index?.count ?? p.count); i += 3) {
      const corners = index ? [index.getX(i), index.getX(i + 1), index.getX(i + 2)] : [i, i + 1, i + 2];
      a.fromBufferAttribute(p, corners[0]);
      b.fromBufferAttribute(p, corners[1]).sub(a);
      c.fromBufferAttribute(p, corners[2]).sub(a);
      const n = b.cross(c);
      const x = Math.abs(n.x),
        y = Math.abs(n.y),
        z = Math.abs(n.z);
      for (const j of corners) {
        uv[2 * j] = (x >= y && x >= z ? p.getZ(j) : p.getX(j)) / 0.49;
        uv[2 * j + 1] = (y > x && y >= z ? p.getZ(j) : p.getY(j)) / 0.49;
      }
    }
    mesh.geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    const m = mesh === blocks ? basalt : stones.material;
    m.color.setHex(mesh === blocks ? 0xa4a8a0 : 0xb5b0a4);
    m.map = map;
    m.needsUpdate = true;
  }
  dressed.add(blocks);
}

const lawnMesh = (root) => root?.getObjectByName("core_workout_garden_lawn__coastal_bentgrass_turf");

export function bindWorkoutLawn(shellRoot) {
  const lawn = lawnMesh(shellRoot);
  if (!lawn || dressed.has(lawn)) return lawn;
  const base = lawn.userData.baseMaterial || lawn.material;
  if (!base.map) return lawn;
  const map = cutGrass(base);
  for (const m of new Set([lawn.material, ...Object.values(lawn.userData.styleMaterials || {})])) {
    if (m !== base && m?.map === base.map) m.map = map;
  }
  base.map.dispose();
  base.map = map;
  dressed.add(lawn);
  return lawn;
}

function gravel(mesh) {
  const rng = random(241),
    size = 256;
  const bytes = new Uint8Array(size * size * 4);
  // A sub-centimetre bedding course peeks between larger, overlapping rounded chips.
  for (let i = 0; i < bytes.length; i += 4) {
    const v = 112 + rng() * 62;
    bytes[i] = bytes[i + 1] = bytes[i + 2] = v;
    bytes[i + 3] = 255;
  }
  for (let i = 0; i < 2200; i++) {
    const x = Math.floor(rng() * size),
      y = Math.floor(rng() * size),
      angle = rng() * turn,
      c = Math.cos(angle),
      s = Math.sin(angle);
    const r = 1.5 + rng() * 5,
      w = r * (0.45 + 0.55 * rng());
    const light = 140 + 92 * rng(),
      ochre = 24 * (rng() - 0.3);
    for (let j = -Math.ceil(r); j <= r; j++)
      for (let k = -Math.ceil(r); k <= r; k++) {
        const d = ((j * c + k * s) / r) ** 2 + ((k * c - j * s) / w) ** 2;
        if (d >= 1) continue;
        const idx = 4 * (((y + k + size) % size) * size + ((x + j + size) % size));
        const shade = light * (1 - 0.33 * d * d * d) - (j / r) * 12;
        bytes[idx] = Math.min(255, shade + ochre);
        bytes[idx + 1] = Math.min(255, shade);
        bytes[idx + 2] = Math.min(255, shade - ochre);
      }
  }
  const p = mesh.geometry.attributes.position;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    // Project obliquely to keep chips finite on the narrow, vertical edge.
    uv[i * 2] = (p.getX(i) + p.getY(i) * 0.8) / 0.6;
    uv[i * 2 + 1] = (p.getZ(i) + p.getY(i) * 0.67) / 0.6;
  }
  mesh.geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  mesh.material.map = tile(mesh.material, bytes, size);
  mesh.material.color.setHex(0xb5b4ac);
}

// Grow from the artist's crowns. Each glTF leaf has coincident base vertices on the bed.
function crowns(p, stones) {
  const roots = [];
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) > 0.054) continue;
    const x = p.getX(i),
      z = p.getZ(i);
    const root = roots.find((r) => (r.x - x) ** 2 + (r.z - z) ** 2 < 0.055 ** 2);
    if (!root) roots.push({ x, z, n: 1 });
    else {
      root.n++;
      root.x += (x - root.x) / root.n;
      root.z += (z - root.z) / root.n;
    }
  }
  // Some original crowns were buried by later basalt placement. A blade emerging
  // through the top looks like a scratch on stone. Test once in garden coordinates.
  if (!stones) return roots;
  const ray = new THREE.Raycaster();
  ray.ray.direction.set(0, -1, 0);
  return roots.filter(({ x, z }) => {
    ray.ray.origin.set(x, 1, z);
    return ray.intersectObject(stones, false).length === 0;
  });
}

function sedges(batch, roots, rng, sage, obstacles) {
  const { position, color, index } = batch;
  const point = new THREE.Vector3();
  for (const root of roots) {
    const scale = 0.83 + 0.26 * rng();
    const leaves = sage ? 8 : 34;
    for (let i = 0; i < leaves; i++) {
      const a = i * 2.4 + rng() * 0.85,
        dx = Math.cos(a),
        dz = Math.sin(a);
      const outer = Math.sqrt(rng()),
        width = 0.003 + 0.005 * rng();
      const height = (0.21 + 0.195 * rng()) * scale * (1 - 0.18 * outer);
      const reach = (0.055 + 0.19 * outer) * scale;
      const straw = rng() < 0.12;
      const tint = 0.66 + 0.54 * rng();
      const start = position.length / 3,
        first = index.length;
      for (let s = 0; s <= 4; s++) {
        const t = s / 4,
          radius = 0.041 * outer + reach * t * (0.32 + 0.68 * t);
        const x = root.x + dx * radius - 0.047 * t * t,
          z = root.z + dz * radius;
        const y = 0.046 + height * t * (1.87 - (0.82 + 0.68 * outer) * t);
        const w = width * (1.04 - t * t);
        point.set(x, y, z);
        if (obstacles?.some((box) => box.containsPoint(point))) {
          position.length = start * 3;
          color.length = start * 4;
          index.length = first;
          break;
        }

        const v = position.length / 3;
        for (const sign of [-1, 1]) {
          position.push(x + sign * w * dz, y, z - sign * w * dx);
          const c = tint * (0.16 + 1.26 * t) * (1 + 0.13 * sign);
          color.push(c * (straw ? 1.56 : 1), c * (straw ? 0.85 : 1), c * (straw ? 0.65 : 1), 1);
        }
        if (s) index.push(v - 2, v - 1, v, v, v - 1, v + 1);
      }
    }
  }
}

// Random barycentric coordinates on the original top faces follow both curved edges.
// A clear strip under the cork mat prevents tips poking through the roll and binding.
function tips(batch, geometry, rng) {
  const { position, color, index } = batch;
  const { position: p, normal } = geometry.attributes,
    ids = geometry.index.array;
  for (let i = 0; i < ids.length; i += 3) {
    const a = ids[i],
      b = ids[i + 1],
      c = ids[i + 2];
    if (normal.getY(a) < 0.95) continue;
    const x = p.getX(a),
      z = p.getZ(a);
    const ux = p.getX(b) - x,
      uz = p.getZ(b) - z,
      vx = p.getX(c) - x,
      vz = p.getZ(c) - z;
    const tufts = Math.floor(Math.abs(ux * vz - uz * vx) * 27 + rng());
    for (let j = 0; j < tufts; j++) {
      let u = rng(),
        v = rng();
      if (u + v > 1) {
        u = 1 - u;
        v = 1 - v;
      }
      const cx = x + u * ux + v * vx,
        cz = z + u * uz + v * vz,
        cy = p.getY(a);
      if (cx > 5.1 && cx < 5.87 && cz < -1.51 && cz > -3.51) continue;
      const brightness = 0.71 + rng() * 0.45;
      for (let k = 0; k < 2; k++) {
        const a = rng() * turn,
          dx = Math.cos(a),
          dz = Math.sin(a);
        const h = 0.011 + 0.017 * rng(),
          w = 0.002 + 0.0025 * rng(),
          b = brightness * (0.83 + 0.4 * rng());
        const n = position.length / 3;
        position.push(
          cx - dz * w,
          cy - 0.001,
          cz + dx * w,
          cx + dz * w,
          cy - 0.001,
          cz - dx * w,
          cx + dx * h * 0.9 - 0.006,
          cy + h,
          cz + dz * h * 0.9
        );
        color.push(0.43, 0.49, 0.39, 1, 0.43, 0.49, 0.39, 1, b * 1.17, b * 1.06, b * 0.89, 1);
        index.push(n, n + 2, n + 1);
      }
    }
  }
}

// Yield between the chip texture, foliage batches and lawn tile during streaming.
const yieldToPage = () => globalThis.scheduler?.yield?.() ?? new Promise((resolve) => setTimeout(resolve, 0));

export async function dressWorkoutGarden(root, shellRoot, isDisposed = () => false) {
  if (dressed.has(root) || isDisposed()) return;
  const lawn = lawnMesh(shellRoot);
  const beds = root.getObjectByName("core_workout_garden_gravel_beds__garden_river_gravel");
  const stones = root.getObjectByName("core_workout_garden_river_stones__garden_flamed_basalt");
  const obstacles = beds && stones ? seatStones(stones) : null;
  if (beds) gravel(beds);
  // Reuse the two double-sided foliage batches. No per-frame work or additional draws.
  for (const sage of [false, true]) {
    await yieldToPage();
    if (isDisposed()) return;
    const name = sage ? "salt_meadow_leaf" : "coastal_sedge_leaf";
    const mesh = root.getObjectByName("core_workout_garden_sedge__" + name);
    if (!mesh) continue;
    const roots = crowns(mesh.geometry.attributes.position, stones);
    if (!roots.length) continue;
    const batch = { position: [], color: [], index: [] };
    sedges(batch, roots, random(sage ? 421 : 840), sage, obstacles);
    if (!sage && lawn) tips(batch, lawn.geometry, random(317));
    const g = new THREE.BufferGeometry();
    g.setIndex(batch.index);
    g.setAttribute("position", new THREE.Float32BufferAttribute(batch.position, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(batch.color, 4));
    g.computeVertexNormals();
    mesh.geometry.dispose();
    mesh.geometry = g;
  }
  await yieldToPage();
  if (isDisposed()) return;
  await dressBasalt(root, shellRoot, isDisposed);
  if (isDisposed()) return;
  rim(
    root.getObjectByName("core_workout_garden_spout__dark_bronze"),
    shellRoot?.getObjectByName("core_workout_garden_rill__garden_collecting_water")
  );
  bindWorkoutLawn(shellRoot);
  if (shellRoot) fitGymGlazing(shellRoot);
  dressed.add(root);
}
