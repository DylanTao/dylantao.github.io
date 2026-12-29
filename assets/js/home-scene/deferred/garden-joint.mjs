import * as THREE from "../../three.module.min.js";

// The streamed garden is in the shell's metre coordinates. Keep the original
// walk surfaces intact. All the joinery, gravel and planting share one draw.
const name = "workout_garden_edging";

// Each of the lawn's upper corners is duplicated for the side and top faces.
// They are radial about the mat area, even along the two shallow reverse bends.
function perimeter(lawn) {
  const p = lawn.geometry.attributes.position;
  const corners = new Map();
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) < 0.042) continue;
    const x = p.getX(i),
      z = p.getZ(i);
    corners.set(Math.atan2(z + 1.3, x - 6.8), [x, z]);
  }
  return [...corners].sort(([a], [b]) => a - b).map(([, point]) => point);
}

// Parallel offsets meet on the corner bisector so even the short returns
// along the terrace have a continuous top, without overlapping miter plates.
function edging(quad, loop, profile) {
  const outward = (a, b) => new THREE.Vector2(b[1] - a[1], a[0] - b[0]).normalize();
  const rings = loop.map((p, i) => {
    const before = outward(loop[(i + loop.length - 1) % loop.length], p);
    const after = outward(p, loop[(i + 1) % loop.length]);
    const dir = before.add(after);
    dir.divideScalar(dir.dot(after));
    return profile.map(([d, y]) => [p[0] + dir.x * d, y, p[1] + dir.y * d]);
  });
  for (const [i, a] of rings.entries()) {
    const b = rings[(i + 1) % rings.length];
    for (let j = 1; j < profile.length; j++) quad(a[j - 1], b[j - 1], b[j], a[j], profile[j][2]);
  }
}

// Vertical battens sit in the 30 mm reveal behind the basalt. The shallow
// return at the right closes the change of depth where the gym wall steps.
function screen(quad, random) {
  const left = -1.01,
    right = 1.31,
    top = 1.095,
    face = 10.976;
  quad([10.996, 0, left], [10.996, 0, right], [10.996, top, right], [10.996, top, left], 0x322d25);
  quad([10.996, 0, right], [11.2, 0, right], [11.2, top, right], [10.996, top, right], 0x634c3a);
  quad([10.94, top, left], [10.94, top, right], [10.94, top + 0.03, right], [10.94, top + 0.03, left], 0x594633);
  quad([10.94, top + 0.03, left], [10.94, top + 0.03, right], [11.0, top + 0.03, right], [11.0, top + 0.03, left], 0x7b6851);
  for (let i = 0; i < 40; i++) {
    const z = left + ((right - left) * i) / 40;
    const w = (right - left) / 40 - 0.009;
    const plank = new THREE.Color(0x735f4c).multiplyScalar(0.82 + random() * 0.32);
    const a = [face, 0, z],
      b = [face, 0, z + w],
      c = [face, top, z + w],
      d = [face, top, z];
    quad(a, b, c, d, plank);
    quad(d, c, [10.996, top, z + w], [10.996, top, z], 0x997d60);
    quad(a, d, [10.996, top, z], [10.996, 0, z], 0x68513c);
    quad(b, [10.996, 0, z + w], [10.996, top, z + w], c, 0x5d4430);
  }
}

function riverStone(quad, x, z, size, random) {
  const seams = Array.from({ length: 8 }, (_, i) => {
    const angle = (i * Math.PI) / 4;
    const r = size * (0.9 + 0.18 * random());
    const point = (v, h) => [x + Math.sin(angle) * r * v + 0.22 * h * size, 0.045 + h * r * 0.76, z + Math.cos(angle) * r * v * 0.69];
    return [point(0.86, -0.12), point(1, 0.21), point(0.65, 0.56), point(0.055, 0.63)];
  });
  for (const [i, a] of seams.entries()) {
    const b = seams[(i + 1) % seams.length];
    for (let j = 1; j < a.length; j++)
      quad(a[j - 1], b[j - 1], b[j], a[j], new THREE.Color(0xb1afa4).multiplyScalar(0.74 + 0.092 * j + random() * 0.08), 0.083);
  }
  for (const [a, b, c, d] of [
    [0, 1, 2, 3],
    [0, 3, 4, 7],
    [4, 5, 6, 7],
  ])
    quad(seams[a][3], seams[b][3], seams[c][3], seams[d][3], 0xbbb9b0, 0.083);
}

function rush(quad, x, z, height, random) {
  for (let i = 0; i < 20; i++) {
    const angle = i * 2.4;
    const spread = Math.sqrt(random());
    const length = height * (1.14 - 0.53 * spread) * (0.84 + 0.26 * random());
    const dx = Math.cos(angle),
      dz = Math.sin(angle);
    const leaf = (t, side) => {
      const reach = spread * (0.038 + 0.17 * t * t);
      const width = side * (0.003 + 0.009 * (1 - t * t));
      return [x + dx * reach + dz * width, 0.049 + length * t * (1.6 - 0.76 * spread * t), z + dz * reach - dx * width];
    };
    for (let j = 0; j < 4; j++) {
      const t = j / 4;
      quad(
        leaf(t, -1),
        leaf(t, 1),
        leaf(t + 0.25, 1),
        leaf(t + 0.25, -1),
        new THREE.Color(0x7a8d59).multiplyScalar(0.43 + 0.24 * j + 0.18 * random())
      );
    }
  }
}

// Short fleshy rosettes around the longer, arching sedges. A folded leaf
// gives distinct lit and shadowed faces at the height of a seated viewer.
function rosette(quad, x, z, size, random) {
  const y = 0.049;
  for (let i = 0; i < 16; i++) {
    const angle = i * 2.4 + random() * 0.1;
    const dx = Math.cos(angle),
      dz = Math.sin(angle);
    const outer = (i + 2) / 18;
    const radius = size * (0.08 + 0.98 * outer);
    const h = size * (1.3 - outer * 0.85) * (0.8 + 0.38 * random());
    const w = size * (0.06 + 0.075 * outer);
    const point = (d, v, across) => [x + dx * d * radius + dz * w * across, y + v * h, z + dz * d * radius - dx * w * across];
    const tint = new THREE.Color(0x75916e).multiplyScalar(0.75 + random() * 0.34);
    const tip = point(1, 1, 0);
    const mid = point(0.45, 0.66, 0);
    for (const side of [-1, 1]) {
      const edge = point(0.5, 0.74, side);
      quad(point(0.06, 0, 0), point(0.06, 0, side * 0.32), edge, mid, tint);
      quad(mid, edge, tip, point(0.77, 0.89, 0), tint.clone().multiplyScalar(1.28));
    }
  }
}

export function knitGarden(root, shell) {
  const lawn = shell?.getObjectByName("core_workout_garden_lawn__coastal_bentgrass_turf");
  const beds = root?.getObjectByName("core_workout_garden_gravel_beds__garden_river_gravel");
  const map = beds?.material.map;
  if (!lawn || !map?.image?.data || beds.getObjectByName(name)) return;
  const loop = perimeter(lawn);
  if (loop.length !== 38) return;
  const positions = [],
    colors = [],
    uv = [],
    indices = [];
  let seed = 231;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  // Use one texel on solids and compensate for its tint. The ground still
  // samples the full repeating gravel tile prepared by the garden loader.
  const image = map.image;
  const solid = new THREE.Color()
    .fromArray(image.data)
    .multiplyScalar(1 / 255)
    .convertSRGBToLinear();
  if (Math.min(solid.r, solid.g, solid.b) < 0.01) return;
  const quad = (a, b, c, d, tint, tile = 0) => {
    const base = positions.length / 3;
    const color = new THREE.Color(tint);
    // Box-project each face of the cobbles so the fine grain doesn't pull
    // into long streaks on near-vertical sides. The gravel projects from above.
    let u = 0,
      v = 2;
    if (tile) {
      const edge = (p) => new THREE.Vector3(p[0] - a[0], p[1] - a[1], p[2] - a[2]);
      const n = edge(b).cross(edge(c));
      if (Math.abs(n.x) > Math.max(Math.abs(n.y), Math.abs(n.z))) u = 1;
      else if (Math.abs(n.z) > Math.abs(n.y)) v = 1;
    }
    for (const point of [a, b, c, d]) {
      positions.push(...point);
      if (tile) {
        uv.push(point[u] / tile, point[v] / tile);
        colors.push(color.r, color.g, color.b);
      } else {
        uv.push(0.5 / image.width, 0.5 / image.height);
        colors.push(color.r / solid.r, color.g / solid.g, color.b / solid.b);
      }
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  edging(quad, loop, [
    [0, 0.038],
    [0.008, 0.032, 0x403b2c],
    [0.016, 0.037, 0x867257],
    [0.022, 0.038, 0xb2966f],
    [0.027, 0.034, 0x68533e],
    [0.082, 0.023, 0xb8a88f],
    [0.086, 0.019, 0x90816a],
    [0.086, -0.018, 0x5f5547],
  ]);

  // A single dry stream runs alongside the trough. The old planted mound
  // stays beneath it, with the exposed roots and rocks in their native seats.
  const bank = new THREE.SplineCurve(
    [
      [9.93, -1.03],
      [9.875, -0.5],
      [9.73, -0.07],
      [9.52, 0.265],
      [9.426, 0.508],
      [9.357, 0.82],
      [9.25, 1.23],
      [9.22, 1.31],
    ].map((p) => new THREE.Vector2(...p))
  )
    .getPoints(28)
    .map((p) => p.toArray());
  bank.push([9.58, 1.574]);
  const level = 0.051,
    back = 10.958;
  const at = ([x, z]) => [x, level, z];
  for (let i = 1; i < bank.length; i++) {
    const a = bank[i - 1],
      b = bank[i];
    quad(at(a), at(b), at([back, b[1]]), at([back, a[1]]), 0x9b9a90, 0.51);
  }
  const bed = [[...bank[0]], [back, bank[0][1]], [back, bank.at(-1)[1]], ...bank.slice(1).reverse()];
  edging(quad, bed, [
    [0, level],
    [0.012, 0.054, 0x5e503e],
    [0.025, 0.055, 0x9e835d],
    [0.033, 0.05, 0x675340],
    [0.033, -0.019, 0x514535],
  ]);
  screen(quad, random);
  rush(quad, 10.78, -0.82, 0.48, random);
  rush(quad, 10.607, -0.824, 0.32, random);
  const stoneRanges = [];
  for (const [x, z, s] of [
    [10.374, -0.79, 0.156],
    [10.176, -0.808, 0.076],
    [10.031, -0.38, 0.114],
    [9.947, -0.217, 0.064],
    [10.321, 1.41, 0.14],
  ]) {
    const start = positions.length / 3;
    riverStone(quad, x, z, s, random);
    stoneRanges.push({ start, end: positions.length / 3, x, z });
  }
  for (const [x, z, s] of [
    [10.52, -0.914, 0.094],
    [10.079, -0.748, 0.133],
    [10.09, -0.91, 0.073],
    [10.164, -0.624, 0.059],
    [9.933, -0.092, 0.076],
    [9.846, 0.016, 0.057],
    [10.554, 1.418, 0.132],
    [10.683, 1.376, 0.09],
  ])
    rosette(quad, x, z, s, random);
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  // Keep rounded worn faces on the small cobbles while the screen, coping
  // and leaves retain crisp edges. These are flattened, tilted ellipsoids.
  const direction = new THREE.Vector3();
  for (const { start, end, x, z } of stoneRanges) {
    for (let i = start; i < end; i++) {
      const h = positions[i * 3 + 1] - 0.045;
      direction.set(positions[i * 3] - x - 0.29 * h, 4.3 * h, 2.1 * (positions[i * 3 + 2] - z)).normalize();
      geometry.attributes.normal.setXYZ(i, direction.x, direction.y, direction.z);
    }
  }
  const material = new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: 0.87, vertexColors: true });
  material.name = "garden stone edging";
  const edgingMesh = new THREE.Mesh(geometry, material);
  edgingMesh.name = name;
  edgingMesh.userData.walk = "through";
  edgingMesh.userData.installationGroup = "exterior";
  beds.add(edgingMesh);
  return edgingMesh;
}
