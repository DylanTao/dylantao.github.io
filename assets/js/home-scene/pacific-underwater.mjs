import * as THREE from "../three.module.min.js";
import { swim } from "./undersea/fish-path.mjs?v=glide-20261229";
import { leopardBody, leopardGLSL, leopardSeason, leopardSkinGLSL, moveLeopard } from "./undersea/leopard.mjs?v=sand-20261228";
import { createSwimStroke } from "./swim-stroke.mjs?v=palm-20261228";
import { DIVE } from "./pacific-diving.mjs";
import { SEA_LEVEL, causticUniforms, seaCausticsGLSL, sandDetailGLSL } from "./sea-optics.mjs";
import { coastWindGLSL, windGLSLFloat } from "./wind-field.mjs";
import { bindOceanWind, oceanFieldGLSL, OCEAN_WIND, WATER_IOR } from "./ocean-spectrum.mjs";
export { createCrossing } from "./undersea/crossing.mjs?v=reef-20261228";

// Original procedural geometry. Habitat notes and source credits are in docs/sea/underwater-runtime.md.
const TAU = 2 * Math.PI;
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sand = new THREE.Color(0x938975);
const stone = new THREE.Color(0x535549);
const brown = new THREE.Color(0x47492a);
const olive = new THREE.Color(0x898548);
const green = new THREE.Color(0x485631);

function rng(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  };
}

export { continuousDiveBed } from "./pacific-diving.mjs";

function meshData({ sway = true } = {}) {
  const position = [],
    color = [],
    motion = sway ? [] : null,
    indices = [];
  return {
    position,
    indices,
    add(x, y, z, tint, motionHeight = 0, phase = 0) {
      const index = position.length / 3;
      position.push(x, y, z);
      color.push(tint.r, tint.g, tint.b);
      motion?.push(motionHeight, phase);
      return index;
    },
    quad(a, b, c, d) {
      indices.push(a, c, b, b, c, d);
    },
    geometry({ normals = true } = {}) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
      geometry.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
      if (motion) geometry.setAttribute("diveMotion", new THREE.Float32BufferAttribute(motion, 2));
      geometry.setIndex(indices);
      if (normals) geometry.computeVertexNormals();
      return geometry;
    },
  };
}

// Area-weighted normals for the two large, densely indexed surfaces.
// Keep triangle order and Float32 rounding identical to computeVertexNormals,
// but let Walk resume between small runs of faces and vertices.
function* finishSurface(geometry) {
  const positions = geometry.attributes.position.array;
  const indices = geometry.index.array;
  const normals = new Float32Array(positions.length);
  const a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    face = new THREE.Vector3();
  function accumulate(offset) {
    normals[offset] += face.x;
    normals[offset + 1] += face.y;
    normals[offset + 2] += face.z;
  }
  for (let i = 0; i < indices.length; i += 3) {
    if (i % (3 * 2048) === 0) yield;
    const ia = 3 * indices[i],
      ib = 3 * indices[i + 1],
      ic = 3 * indices[i + 2];
    b.fromArray(positions, ib);
    a.fromArray(positions, ia).sub(b);
    face.fromArray(positions, ic).sub(b).cross(a);
    accumulate(ia);
    accumulate(ib);
    accumulate(ic);
  }
  for (let i = 0; i < normals.length; i += 3) {
    if (i % (3 * 4096) === 0) yield;
    a.fromArray(normals, i).normalize().toArray(normals, i);
  }
  geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  return geometry;
}

function* bedSurvey(floorAt, minX, minZ, maxX, maxZ, compact) {
  // A single, linearly filtered map for sediment and contact shade. Its grid
  // coincides with the mesh vertices. RG stores depth in millimetres, B the
  // footing, A valid bed. Never interpolate a particle over an excluded cell.
  const step = compact ? 3 : 4;
  const nx = (maxX - minX) * step + 1,
    nz = (maxZ - minZ) * step + 1;
  const pixels = new Uint8Array(nx * nz * 4);
  for (let j = 0; j < nz; j++) {
    if (j % 16 === 0) yield;
    for (let i = 0; i < nx; i++) {
      const h = floorAt(minX + i / step, minZ + j / step, null);
      if (h === null) continue;
      const depth = clamp(Math.round((SEA_LEVEL - h) * 1000), 0, 65535);
      const k = (j * nx + i) * 4;
      pixels[k] = depth >>> 8;
      pixels[k + 1] = depth & 255;
      pixels[k + 3] = 255;
    }
  }
  function contact(x, z, c, s, a, b) {
    const dx = (x - minX) * step,
      dz = (z - minZ) * step;
    const extent = Math.ceil((Math.max(a, b) + 0.55) * step);
    for (let j = Math.max(0, Math.floor(dz) - extent); j <= Math.min(nz - 1, dz + extent); j++) {
      for (let i = Math.max(0, Math.floor(dx) - extent); i <= Math.min(nx - 1, dx + extent); i++) {
        const u = ((i - dx) * c + (j - dz) * s) / (step * (a + 0.15));
        const v = ((j - dz) * c - (i - dx) * s) / (step * (b + 0.15));
        const k = (j * nx + i) * 4 + 2;
        const dark = Math.max(0, 1 - 0.58 * (u * u + v * v));
        pixels[k] = Math.max(pixels[k], Math.round(255 * dark));
      }
    }
  }
  const chart = new THREE.DataTexture(pixels, nx, nz);
  chart.magFilter = chart.minFilter = THREE.LinearFilter;
  chart.needsUpdate = true;
  const mapping = new THREE.Vector4(minX - 0.5 / step, minZ - 0.5 / step, step / nx, step / nz);
  return { chart, mapping, contact };
}

function* makeBed(bedAt, excluded, compact, anchors) {
  // The static floor never uses the motion attribute of the fins and shafts.
  const data = meshData({ sway: false });
  const size = compact ? 1 : 0.5;
  const minX = DIVE.bounds.minX - 10,
    maxX = DIVE.bounds.maxX + 10,
    minZ = DIVE.bounds.minZ - 11,
    maxZ = DIVE.bounds.maxZ;
  const rows = [],
    shade = new THREE.Color();
  for (let z = minZ; z <= maxZ; z += size) {
    if (rows.length % 6 === 0) yield;
    const row = [];
    for (let x = minX; x <= maxX; x += size) {
      const bed = bedAt(x, z);
      if (!bed || bed.height > SEA_LEVEL + 0.08 || excluded(x, z)) {
        row.push(null);
        continue;
      }
      const irregular = 0.9 + Math.sin(x * 3.72 + z * 5.1) * 0.07 + Math.cos(x * 1.78 - z * 3.45) * 0.06;
      shade
        .copy(sand)
        .lerp(stone, clamp(bed.rock, 0, 1))
        .multiplyScalar(irregular);
      row.push(data.add(x, bed.height - 0.045, z, shade));
    }
    rows.push(row);
  }
  for (let j = 1; j < rows.length; j++) {
    if (j % 16 === 0) yield;
    for (let i = 1; i < rows[j].length; i++) {
      const a = rows[j - 1][i - 1],
        b = rows[j - 1][i],
        c = rows[j][i - 1],
        d = rows[j][i];
      if (a !== null && b !== null && c !== null && d !== null) data.quad(a, b, c, d);
    }
  }
  // Small hard pockets and surface stones carry the holdfasts. They sit on the
  // projected bed in the authored section of reef and share its material.
  // Interpolate on the same diagonal as data.quad. The coarse bed can sit
  // above or below the survey, particularly on a sloping shelf.
  const height = (index) => data.position[index * 3 + 1];
  function floorAt(x, z, fallback) {
    const u = (x - minX) / size,
      v = (z - minZ) / size;
    const i = Math.floor(u),
      j = Math.floor(v);
    const a = rows[j]?.[i],
      b = rows[j]?.[i + 1],
      c = rows[j + 1]?.[i],
      d = rows[j + 1]?.[i + 1];
    if (a == null || b == null || c == null || d == null) return fallback;
    const s = u - i,
      t = v - j;
    return s + t <= 1 ? (1 - s - t) * height(a) + s * height(b) + t * height(c) : (s + t - 1) * height(d) + (1 - t) * height(b) + (1 - s) * height(c);
  }
  const { chart, mapping, contact } = yield* bedSurvey(floorAt, minX, minZ, maxX, maxZ, compact);
  // Fractured shelves run across a stand. The occasional loose stone on the
  // fringe breaks up the edge. Keep the sand channels between stands.
  function ledge(chips, x, z, angle, length, width, height, tone) {
    const level = floorAt(x, z, null);
    if (level == null) return;
    const start = data.position.length / 3;
    const c = Math.cos(angle),
      s = Math.sin(angle);
    contact(x, z, c, s, length, width);
    const sides = 6;
    const roll = chips() - 0.5,
      pitch = chips() - 0.5;
    for (let i = 0; i < sides; i++) {
      const a = (TAU * (i + 0.36 * chips())) / sides;
      const u = Math.cos(a) * mix(0.76, 1.15, chips()),
        v = Math.sin(a) * mix(0.8, 1.1, chips());
      const dx = c * length * u - s * width * v,
        dz = s * length * u + c * width * v;
      const inset = mix(0.63, 0.89, chips());
      const top = height * clamp(0.72 + pitch * u + roll * v, 0.15, 1);
      shade.copy(stone).multiplyScalar(0.54);
      data.add(x + dx, floorAt(x + dx, z + dz, level) - 0.055, z + dz, shade);
      shade.copy(stone).lerp(sand, tone + 0.14 * chips());
      data.add(x + inset * dx, floorAt(x + inset * dx, z + inset * dz, level) + top, z + inset * dz, shade);
    }
    const crown = data.add(x, level + height, z, shade);
    for (let i = 0; i < sides; i++) {
      const a = start + i * 2,
        b = start + ((i + 1) % sides) * 2;
      data.quad(a, b, a + 1, b + 1);
      data.indices.push(crown, b + 1, a + 1);
    }
  }
  for (let k = 0; k < anchors.length; k++) {
    if (k % 12 === 0) yield;
    const { x, z } = anchors[k];
    // Shared shelves keep their shape when compact mode omits smaller chips.
    const chips = rng(Math.imul(Math.round(x * 1000), 3157) ^ Math.round(z * 1000));
    const bearing = 0.62 * Math.sin(0.21 * x + 0.16 * z) + 0.26 * (chips() - 0.5);
    const c = Math.cos(bearing),
      s = Math.sin(bearing);
    const span = mix(0.38, 1.23, chips()),
      side = chips() < 0.5 ? 1 : -1;
    const height = mix(0.08, 0.18, chips());
    if (chips() < 0.73)
      ledge(chips, x + side * c * span * 0.42, z + side * s * span * 0.42, bearing, span, span * mix(0.34, 0.64, chips()), height, 0.38);
    for (let i = 0; i < (compact ? 1 : 3); i++) {
      const along = span * (chips() * 2 - 1.1),
        across = mix(0.28, 0.93, chips()) * (chips() < 0.54 ? -1 : 1);
      const r = mix(0.07, 0.43, chips() ** 2);
      ledge(
        chips,
        x + along * c - across * s,
        z + along * s + across * c,
        bearing + chips() * 0.8 - 0.4,
        r,
        r * mix(0.4, 0.96, chips()),
        Math.min(0.134, r * mix(0.28, 0.66, chips())),
        chips() * 0.59 + 0.11
      );
    }
  }
  yield;
  const rocks = rng(98757);
  for (let k = 0; k < anchors.length; k++) {
    if (k % 24 === 0) yield;
    const anchor = anchors[k];
    const { x, z } = anchor;
    const y = floorAt(x, z, anchor.y);
    const start = data.position.length / 3;
    const sx = mix(0.23, 0.53, rocks()),
      sz = mix(0.17, 0.42, rocks());
    const crest = mix(0.1, 0.26, rocks()),
      slope = TAU * rocks();
    contact(x, z, 1, 0, sx, sz);
    // Bury the roots in the crown. The rock and plant now share a height
    // even when the compact mesh samples a different part of the slope.
    anchor.root = y + crest * 0.45;
    for (let j = 0; j <= 2; j++) {
      const ring = [1, 0.75, 0.27][j];
      for (let i = 0; i < 7; i++) {
        const a = (i * TAU) / 7 + slope,
          r = ring * mix(0.87, 1.13, rocks()),
          px = x + Math.cos(a) * sx * r,
          pz = z + Math.sin(a) * sz * r;
        const lift = j === 0 ? -0.056 : crest * (j === 1 ? 0.5 : 0.88) * (0.94 + 0.36 * Math.cos(a - slope) + 0.15 * rocks());
        const py = floorAt(px, pz, y);
        shade.copy(stone).lerp(sand, 0.02 + 0.22 * j + 0.14 * rocks());
        data.add(px, py + lift, pz, shade);
        if (j) data.quad(start + (j - 1) * 7 + i, start + (j - 1) * 7 + ((i + 1) % 7), start + j * 7 + i, start + j * 7 + ((i + 1) % 7));
      }
    }
    const center = data.add(x, y + crest, z, shade);
    for (let i = 0; i < 7; i++) data.indices.push(center, start + 14 + ((i + 1) % 7), start + 14 + i);
  }
  yield;
  return { geometry: yield* finishSurface(data.geometry({ normals: false })), chart, mapping };
}

// Small stands at opposing ends of the cove. Seeded ribbons rise from the
// rendered seabed. Sparse nearshore plants favour real captured rock; the deeper
// holdfasts stand in the visitor coast's extrapolated reef habitat.
function holdfasts(bedAt, excluded, compact) {
  const random = rng(81418);
  const anchors = [];
  const patches = [
    [-12.5, -36.4, 4.5, 4.5],
    [-3.4, -41.9, 4.7, 3.7],
    [12.3, -41.6, 4.6, 3.7],
    [20, -37.3, 4.5, 3.6],
    [-5, -52, 6, 5],
    [10, -55, 4, 6],
    [-3, -65, 5, 4],
    [-6, -72, 5, 3],
    [-7.5, -60.5, 4, 3],
    [13, -68, 6, 5],
  ];
  for (const [cx, cz, rx, rz] of patches) {
    const candidates = [];
    for (let i = 0; i < 48; i++) {
      const a = random() * TAU,
        r = Math.sqrt(random()),
        x = cx + Math.cos(a) * r * rx,
        z = cz + Math.sin(a) * r * rz,
        bed = bedAt(x, z);
      const depth = bed ? SEA_LEVEL - bed.height : 0;
      if (depth < 1.5 || depth > 14.1 || excluded(x, z)) continue;
      candidates.push({
        x,
        z,
        y: bed.height - 0.055,
        depth,
        score: random() + 1.25 * bed.rock,
        sampledRock: bed.rock > 0.25,
      });
    }
    candidates.sort((a, b) => b.score - a.score);
    let added = 0;
    for (const a of candidates) {
      if (anchors.some((b) => Math.hypot(a.x - b.x, a.z - b.z) < 0.96)) continue;
      anchors.push(a);
      if (++added >= (compact ? 8 : 12)) break;
    }
  }
  return anchors;
}

// Integrate the blade strips into two horizontal layers, one near the
// floating tips and one through the lower fronds. The field represents
// their average cover over a sway cycle. It is built once with the mesh.
function canopyField(anchors, compact) {
  let x0 = Infinity,
    z0 = Infinity,
    x1 = -Infinity,
    z1 = -Infinity;
  for (const a of anchors) {
    x0 = Math.min(x0, a.x);
    x1 = Math.max(x1, a.x);
    z0 = Math.min(z0, a.z);
    z1 = Math.max(z1, a.z);
  }
  // Allow for the lean of the longest stipe, the blade and a clear border.
  const scale = compact ? 3 : 5;
  const width = anchors.length ? Math.ceil((x1 - x0 + 14) * scale) : 1;
  const height = anchors.length ? Math.ceil((z1 - z0 + 14) * scale) : 1;
  const originX = anchors.length ? x0 - 7 : 0;
  const originZ = anchors.length ? z0 - 7 : 0;
  const cover = new Uint8Array(width * height * 2);
  const mapping = new THREE.Vector4(originX, originZ, scale / width, scale / height);

  function segment(p, ring) {
    // The three vertices at each sample run from the left edge across the
    // midrib to the right edge. Measure the projected area of this strip.
    const j = (ring + 1) * 3,
      k = j - 9;
    const depth = SEA_LEVEL - (p[j + 1] + p[k + 1]) * 0.5;
    if (depth > 4.5) return;
    const dx = p[j] - p[k],
      dz = p[j + 2] - p[k + 2];
    const wx = 0.5 * (p[j + 3] - p[j - 3] + p[k + 3] - p[k - 3]);
    const wz = 0.5 * (p[j + 5] - p[j - 1] + p[k + 5] - p[k - 1]);
    const area = Math.abs(dx * wz - dz * wx);
    const x = (0.5 * (p[k] + p[j]) - originX) * scale - 0.5;
    const z = (0.5 * (p[k + 2] + p[j + 2]) - originZ) * scale - 0.5;
    // A soft penumbra for scattered light. Scale the kernel by area so a
    // lower tessellation does not change the light under one blade.
    const radius = 0.51,
      reach = radius * scale,
      inv = 1 / (reach * reach);
    const near = clamp((2.5 - depth) / 1.75, 0, 1);
    const strength = ((3 * 255) / (Math.PI * radius * radius)) * area * clamp(4.5 - depth, 0, 1);
    for (let v = Math.max(0, Math.ceil(z - reach)); v <= z + reach && v < height; v++) {
      for (let u = Math.max(0, Math.ceil(x - reach)); u <= x + reach && u < width; u++) {
        const weight = 1 - ((u - x) ** 2 + (v - z) ** 2) * inv;
        if (weight <= 0) continue;
        const i = (v * width + u) * 2;
        const contribution = strength * weight * weight;
        cover[i] = Math.min(255, cover[i] + Math.round(contribution * near));
        cover[i + 1] = Math.min(255, cover[i + 1] + Math.round(contribution * (1 - near)));
      }
    }
  }
  const texture = new THREE.DataTexture(cover, width, height, THREE.RGFormat);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return { mapping, texture, segment };
}

function* kelpGeometry(anchors, compact, canopy, visitor) {
  const blades = compact ? 13 : 21;
  const steps = compact ? 5 : 9;
  // The two stems and each strip use a fixed number of rings. Allocate the
  // final arrays once, avoiding the grow-and-copy cost of thousands of strips.
  const vertices = anchors.length * (54 + 3 * (steps + 1) * blades) + (visitor ? visitor.coords.length / 3 : 0);
  const quads = anchors.length * (48 + 2 * steps * blades);
  const position = new Float32Array(vertices * 3),
    color = new Float32Array(vertices * 3),
    motion = new Float32Array(vertices * 2);
  const indices = new (vertices > 65535 ? Uint32Array : Uint16Array)(quads * 6 + (visitor?.indices.length ?? 0));
  let count = 0,
    next = 0;
  function add(x, y, z, tint, height, phase) {
    const i = count++;
    position[3 * i] = x;
    position[3 * i + 1] = y;
    position[3 * i + 2] = z;
    color[3 * i] = tint.r;
    color[3 * i + 1] = tint.g;
    color[3 * i + 2] = tint.b;
    motion[2 * i] = height;
    motion[2 * i + 1] = phase;
  }
  function quad(a, b, c, d) {
    indices[next++] = a;
    indices[next++] = c;
    indices[next++] = b;
    indices[next++] = b;
    indices[next++] = c;
    indices[next++] = d;
  }
  const random = rng(3227),
    tint = new THREE.Color();
  for (const { x, root: y, z } of anchors) {
    yield;
    const depth = SEA_LEVEL - y;
    const height = Math.min(10.5, depth - mix(0.36, 0.57, random()));
    const phase = random() * TAU,
      heading = mix(-0.83, 0.7, random());
    const spread = mix(0.18, 0.47, random()),
      drift = mix(0.07, 0.27, random());
    // Two unequal stipes share the holdfast. Two nine-ring triangular
    // stems cost less than one eleven-ring pentagonal stem.
    const stems = [];
    for (let side = 0; side < 2; side++) {
      const stem = [],
        reach = side ? height * mix(0.58, 0.94, random()) : height;
      const bend = (side ? -1 : 1) * spread * Math.sqrt(reach);
      for (let i = 0; i <= 8; i++) {
        const q = i / 8,
          w = mix(0.027, 0.008, q),
          h = q * reach;
        const sweep = drift * h * (0.5 + 0.85 * q ** 5);
        const across = bend * (Math.sin(q * 2.4) + 0.14 * Math.sin(q * 6.2 + phase) * q);
        const px = x + Math.cos(heading) * sweep - Math.sin(heading) * across;
        const pz = z + Math.sin(heading) * sweep + Math.cos(heading) * across;
        const start = count;
        stem.push({ px, pz, h });
        for (let j = 0; j < 3; j++) {
          const a = (j * TAU) / 3 + phase;
          add(px + Math.cos(a) * w, y + h, pz + Math.sin(a) * w, brown, h, phase);
          const next = (j + 1) % 3;
          if (i) quad(start - 3 + j, start - 3 + next, start + j, start + next);
        }
      }
      stems.push(stem);
    }
    for (let i = 0; i < blades; i++) {
      const side = i % 2,
        k = Math.floor(i / 2),
        n = Math.floor((blades + 1 - side) / 2);
      // Pin the blade to an actual ring, including its sway phase.
      const ring = Math.round(1 + 7 * (k / (n - 1)) ** 0.84);
      const { px, pz, h } = stems[side][ring];
      const q = h / height;
      const wing = (k + side) % 2 ? 1 : -1;
      // Older blades reach across the current. The tips trail together
      // where the taller stipe turns along the waterline.
      const spreadAngle = mix(0.84, 2.34, random());
      const a = heading + wing * mix(spreadAngle, 0.46, q ** 2) + 0.29 * Math.cos(phase + k);
      const dx = Math.cos(a),
        dz = Math.sin(a);
      const length = mix(0.48, 1.12, random()) * (0.7 + 0.58 * q);
      const width = mix(0.041, 0.079, random());
      const curl = mix(-0.15, 0.18, random()),
        rise = mix(0.16, 0.5, random());
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const w = width * (0.05 + 0.95 * Math.sin(Math.PI * t) ** 0.7) * (1 + 0.18 * Math.sin(13 * t + i));
        const offset = curl * Math.sin(t * 4.3) * t;
        // Turn the midrib below the swell. Leave room for both the wave
        // along the blade and the full roll of its edges.
        const lift = Math.min(rise * t, depth - h - 0.29 - w - 0.08 * t) + 0.08 * Math.sin(t * 6.1 + i) * t;
        const roll = Math.sin(t * 7 + i);
        const ring = count;
        const value = 0.76 + 0.24 * Math.sin(phase + i * 1.16 + t * 7.4) ** 2;
        for (const edge of [-1, 0, 1]) {
          tint
            .copy(green)
            .lerp(olive, 0.19 + q * 0.33 + (edge === 0 ? 0.31 : 0.02))
            .multiplyScalar(value);
          const cross = offset + w * edge * (1 - 0.55 * roll * roll);
          const top = h + lift + roll * w * edge - 0.04 * q * t * t;
          add(px + dx * t * length - dz * cross, y + top, pz + dz * t * length + dx * cross, tint, h + 0.25 * t, phase);
        }
        if (s) {
          canopy.segment(position, ring);
          quad(ring - 3, ring - 2, ring, ring + 1);
          quad(ring - 2, ring - 1, ring + 1, ring + 2);
        }
      }
    }
  }
  yield;
  const geometry = new THREE.BufferGeometry();
  if (visitor) {
    // The same opaque draw carries the animal after the last blade. A
    // negative phase distinguishes its local coordinates from fixed kelp.
    geometry.userData.plantIndices = next;
    position.set(visitor.coords, count * 3);
    color.set(visitor.colours, count * 3);
    motion.set(visitor.markings, count * 2);
    for (const index of visitor.indices) indices[next++] = count + index;
    geometry.setDrawRange(0, geometry.userData.plantIndices);
    yield;
  }
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(color, 3));
  geometry.setAttribute("diveMotion", new THREE.BufferAttribute(motion, 2));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  return yield* finishSurface(geometry);
}

function fishGeometry(garibaldi) {
  const data = meshData();
  const back = new THREE.Color(garibaldi ? 0xca4c0e : 0x285356);
  const flank = new THREE.Color(garibaldi ? 0xff7716 : 0x89aba9);
  const belly = new THREE.Color(garibaldi ? 0xffad51 : 0xd3d9c8);
  const fin = new THREE.Color(garibaldi ? 0xe26312 : 0x527873);
  const iris = new THREE.Color(garibaldi ? 0xfdb34c : 0xa4bdaf);
  const pupil = new THREE.Color(0x151e21);
  const depth = garibaldi ? 1 : 0.57;
  const girth = garibaldi ? 1 : 0.73;
  const add = (x, y, z, tint) => data.add(x, y, z, tint, Math.max(0, -x));

  // Section along the spine, from the tail fan through the narrow wrist to the lips.
  // The two sides share one scalloped trailing edge. The shoal has a deeper fork.
  const sections = [
    [-0.211, garibaldi ? 0.051 : 0.043, 0.005, 0],
    [-0.165, 0.021, 0.013, 0],
    [-0.11, 0.055, 0.028, 0.002],
    [-0.04, 0.09, 0.045, 0.006],
    [0.025, 0.099, 0.05, 0.007],
    [0.079, 0.084, 0.046, 0.006],
    [0.122, 0.055, 0.038, 0.004],
    [0.158, 0.031, 0.025, -0.002],
    [0.171, 0.009, 0.012, -0.005],
  ];
  const sides = 10;
  const eyes = new Set();
  const tint = new THREE.Color();
  let previous = [];
  for (let i = 0; i <= sides / 2; i++) {
    const v = Math.cos((i * TAU) / sides);
    const x = garibaldi ? -0.244 - 0.026 * v * v : -0.211 - 0.074 * Math.abs(v);
    previous.push(add(x, v * (garibaldi ? 0.079 : 0.061), 0, tint.copy(fin).lerp(belly, 0.21)));
  }
  previous.push(...previous.slice(1, -1).reverse());
  for (const [k, [x, height, width, rise]] of sections.entries()) {
    const ring = [];
    for (let i = 0; i < sides; i++) {
      const a = (i * TAU) / sides,
        v = Math.cos(a);
      const gill = k === 5 && Math.abs(v) < 0.85;
      const eye = k === 6 && (i === 2 || i === 8);
      tint.copy(flank).lerp(v > 0 ? back : belly, Math.abs(v) ** 1.4);
      if (!k) tint.lerp(fin, 0.8);
      if (gill) tint.multiplyScalar(0.62);
      const index = add(x - (gill ? 0.013 * (1 - v * v) : 0), (rise + v * height) * (k ? depth : 1), Math.sin(a) * width * girth, eye ? pupil : tint);
      if (eye) eyes.add(index);
      ring.push(index);
    }
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      // Mirror the diagonals on the two flanks. At the tips run the diagonal
      // to the thicker part of the fan so neither face lies in the centre plane.
      const reverse = i >= sides / 2 !== (k === 0 && (i === 0 || j === 0));
      if (reverse) data.quad(previous[j], previous[i], ring[j], ring[i]);
      else data.quad(previous[i], ring[i], previous[j], ring[j]);
    }
    previous = ring;
  }
  const lip = add(0.177, -0.005 * depth, 0, back);
  for (let i = 0; i < sides; i++) data.indices.push(lip, previous[i], previous[(i + 1) % sides]);

  // Split the incident triangles at each eye. The iris follows the actual cheek,
  // so the far eye disappears behind the head even at grazing angles.
  const rays = new Map();
  function eyeRay(center, end) {
    if (rays.has(end)) return rays.get(end);
    const [x, y, z] = data.position.slice(center * 3, center * 3 + 3);
    const dx = data.position[end * 3] - x,
      dy = data.position[end * 3 + 1] - y,
      dz = data.position[end * 3 + 2] - z;
    const scale = (garibaldi ? 0.012 : 0.008) / Math.hypot(dx, dy);
    const point = (r, lift, color) => add(x + dx * r * scale, y + dy * r * scale, z + dz * r * scale + Math.sign(z) * lift, color);
    const ray = [point(0.54, 0.0016, pupil), point(0.82, 0.0009, iris), point(1, 0, flank), end];
    rays.set(end, ray);
    return ray;
  }
  const body = data.indices.splice(0);
  for (let i = 0; i < body.length; i += 3) {
    const face = body.slice(i, i + 3);
    const k = face.findIndex((index) => eyes.has(index));
    if (k < 0) {
      data.indices.push(...face);
      continue;
    }
    const center = face[k],
      a = eyeRay(center, face[(k + 1) % 3]),
      b = eyeRay(center, face[(k + 2) % 3]);
    data.indices.push(center, a[0], b[0]);
    for (let j = 1; j < a.length; j++) data.quad(a[j - 1], b[j - 1], a[j], b[j]);
  }

  for (const index of eyes) data.position[3 * index + 2] += Math.sign(data.position[3 * index + 2]) * 0.002;

  // Each fin has two gently raised faces meeting at a common fine edge.
  function vane(outline, center, side = 0) {
    const z = (x) => side * girth * (0.061 - 0.34 * x);
    const rim = outline.map(([x, y]) => add(x, y * depth, z(x), fin));
    const [x, y] = center;
    const crown = (lift) => add(x, y * depth, z(x) + lift * girth, flank);
    const left = crown(-0.006),
      right = crown(0.006);
    for (let i = 0; i < rim.length; i++) {
      const a = rim[i],
        b = rim[(i + 1) % rim.length];
      data.indices.push(right, a, b, left, b, a);
    }
  }
  if (garibaldi) {
    vane(
      [
        [0.075, 0.08],
        [0.033, 0.117],
        [-0.025, 0.125],
        [-0.091, 0.108],
        [-0.13, 0.075],
        [-0.145, 0.05],
        [-0.057, 0.052],
      ],
      [-0.044, 0.091]
    );
    vane(
      [
        [-0.15, -0.04],
        [-0.092, -0.097],
        [-0.046, -0.103],
        [0.006, -0.073],
      ],
      [-0.07, -0.08]
    );
  } else {
    vane(
      [
        [0.052, 0.076],
        [-0.033, 0.15],
        [-0.051, 0.101],
        [-0.107, 0.055],
      ],
      [-0.03, 0.095]
    );
    vane(
      [
        [-0.144, -0.058],
        [-0.089, -0.118],
        [-0.041, -0.066],
      ],
      [-0.09, -0.079]
    );
  }
  for (const side of [-1, 1])
    vane(
      [
        [0.058, 0.011],
        [-0.017, -0.004],
        [-0.059, -0.041],
        [-0.022, -0.048],
        [0.018, -0.038],
        [0.051, -0.017],
      ],
      [0.012, -0.02],
      side
    );
  return data.geometry();
}

// Follow a ray back to the mean sea plane. The same seven wind-driven ripples focus
// light on the bed and the moving animals. Filter the footprint before the branch.
const reefFocusGLSL = `
  uniform float diveTime,diveSun;
  uniform vec3 diveRay;
  uniform vec2 oceanWindOrigin;
  ${coastWindGLSL}
  ${oceanFieldGLSL}
  float oceanWindLocal;
  vec2 reefRefraction;
  ${seaCausticsGLSL}
  float reefFocusAt(vec3 diveWorld, float visibility) {
    float path = max(0., ${SEA_LEVEL} - diveWorld.y) / max(diveRay.y, .08);
    vec2 entry = diveWorld.xz + diveRay.xz * path;
    // Bend the two strongest crossing ripples before they can form a grid.
    // Sample the drift in two directions near the shortest ripple's scale.
    // All submerged surfaces share this ray. Filter its warped footprint below.
    vec2 drift = vec2(.06, -.09) * diveTime;
    vec2 frontA = mat2(.8, -.6, .6, .8) * entry * 9.2 + drift;
    vec2 frontB = mat2(.94, .342, -.342, .94) * entry * 10.7 + drift + 17.1;
    reefRefraction = .084 * (vec2(seaNoise(frontA), seaNoise(frontB)) - .5);
    entry += reefRefraction;
    float footprint = max(length(dFdx(entry)), length(dFdy(entry)));
    if (visibility <= 0. || path > 14. || footprint >= .3 || diveSun <= .06) return 0.;
    oceanWindLocal = coastWindState.z * coastWindGust(entry, ${windGLSLFloat(OCEAN_WIND.rippleLag)});
    float gain = seaCaustics(entry - oceanWindOrigin, diveTime, path, footprint);
    return (min(gain, 3.6) - 1.) * smoothstep(.06,.64,diveSun) * exp(-.105*path);
  }
`;
const reefLightGLSL = `
  varying vec3 diveWorld;
  ${reefFocusGLSL}
  float reefFocus() { return reefFocusAt(diveWorld, 1.); }
`;
function bindReefLight(shader, light) {
  bindOceanWind(shader);
  Object.assign(shader.uniforms, light.caustics, { diveTime: light.time, diveSun: light.power, diveRay: light.ray });
  shader.fragmentShader = reefLightGLSL + shader.fragmentShader;
}

// Refract the same ripples onto the moving skin. Take the position after
// skinning so the light stays in the water as a hand sweeps through it.
function swimmerMaterial(light) {
  const mat = new THREE.MeshLambertMaterial();
  mat.onBeforeCompile = (shader) => {
    bindReefLight(shader, light);
    shader.vertexShader =
      "varying vec3 diveWorld;\n" +
      shader.vertexShader.replace("#include <project_vertex>", "diveWorld=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>");
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
      vec3 n = inverseTransformDirection(normal, viewMatrix);
      float beam = max(0., dot(n, diveRay)) * (1.+.39*reefFocus());
      float depth = max(0.,${SEA_LEVEL}-diveWorld.y);
      vec3 sky = vec3(.135,.24,.25)*(.84+.29*n.y);
      vec3 sun = vec3(.64,.57,.54)*beam;
      vec3 skin = diffuseColor.rgb*(sky+sun);
      float edge = pow(1.-clamp(dot(normal, normalize(vViewPosition)),0.,1.),3.);
      outgoingLight = (skin + vec3(.024,.076,.066)*edge)*(.12+.88*diveSun)*exp(-depth*vec3(.29,.075,.049));
      #include <opaque_fragment>
    `
    );
  };
  mat.customProgramCacheKey = () => "pacific-swimmer";
  return mat;
}

const reefFloorGLSL = `
  uniform sampler2D reefFloor;
  uniform vec4 floorMapping;
  vec4 survey(vec2 p) {
    return texture2D(reefFloor,(p-floorMapping.xy)*floorMapping.zw);
  }
  float bedHeight(vec4 sampleAt) {
    return ${SEA_LEVEL}-dot(sampleAt.rg,vec2(256.,1.))*.255;
  }
`;

function bedMaterial(light, floor, canopy) {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.96,
    metalness: 0,
    envMapIntensity: 0.24,
  });
  mat.onBeforeCompile = (shader) => {
    bindReefLight(shader, light);
    shader.uniforms.leopardActive = light.leopard.active;
    shader.uniforms.leopardPose = light.leopard.pose;
    shader.uniforms.leopardTurn = light.leopard.turn;
    shader.uniforms.reefCanopy = { value: canopy.texture };
    shader.uniforms.canopyMapping = { value: canopy.mapping };
    shader.uniforms.reefFloor = { value: floor.chart };
    shader.uniforms.floorMapping = { value: floor.mapping };
    shader.fragmentShader = shader.fragmentShader.replace(
      reefLightGLSL,
      reefLightGLSL +
        leopardGLSL +
        sandDetailGLSL +
        reefFloorGLSL +
        "\nuniform bool leopardActive; uniform sampler2D reefCanopy; uniform vec4 canopyMapping;\n"
    );
    shader.vertexShader = "varying vec3 diveWorld;\n" + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\ndiveWorld=(modelMatrix*vec4(transformed,1.)).xyz;"
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
      vec2 r=diveWorld.xz;
      float focus=reefFocus();
      float footprint=max(length(dFdx(r)),length(dFdy(r)));
      vec3 sediment=sandDetail(diveWorld,footprint);
      // The little clusters of grains vanish before a pixel spans them.
      // Rotate the close texture away from the plan grid of the bed survey.
      float grit=0.;
      if(footprint<.007) {
        vec2 spot=mat2(.8,.6,-.6,.8)*r*295.+sediment.yz;
        grit=(seaNoise(spot)-.5)*(1.-smoothstep(.001,.007,footprint));
      }
      float sandy=smoothstep(.07,.24,diffuseColor.r);
      float fine=(sediment.x-.5)*.77+(sediment.y-.5)*.22+sandy*(.38*sediment.z+grit*.6);
      float depth=max(0.,${SEA_LEVEL}-diveWorld.y);
      // Follow the same refracted ray as the caustics. The upper layer
      // travels farther across the sand than the deeper one as the sun moves.
      vec2 slope=diveRay.xz/max(.08,diveRay.y);
      vec2 projected=r-canopyMapping.xy+reefRefraction;
      vec2 upper=(projected+slope*max(0.,depth-.75))*canopyMapping.zw;
      vec2 lower=(projected+slope*max(0.,depth-2.5))*canopyMapping.zw;
      float canopy=texture2D(reefCanopy,upper).r*smoothstep(.38,1.1,depth);
      canopy+=texture2D(reefCanopy,lower).g*smoothstep(1.65,3.1,depth);
      float shade=1.-exp(-3.45*canopy);
      if (leopardActive) {
        // Project along the refracted light, with a soft penumbra at the bed.
        vec3 centre=leopardPose[3].xyz;
        vec2 delta=r-centre.xz+slope*(centre.y-diveWorld.y);
        if (dot(delta,delta)<1.) {
          vec2 local=vec2(dot(delta,leopardPose[0].xz),dot(delta,leopardPose[2].xz));
          local.y-=leopardSpine(local.x).y;
          float d=length((local-vec2(.11,0.))*vec2(1.,4.4));
          float wings=length((local-vec2(.19,0.))*vec2(1.85,1.));
          float mask=max(1.-smoothstep(.29,.58,d),1.-smoothstep(.105,.26,wings));
          shade=max(shade,.63*mask);
        }
      }
      // The uncovered shallows keep the ochre of the sand. At depth,
      // the warmer wavelengths have already fallen away.
      float beam=smoothstep(.05,.36,diveSun);
      float shadow=mix(.92,1.15-.81*shade,beam);
      vec3 sandLight=vec3(.36,.63,.58)+vec3(.52,.044,-.026)*beam*exp(-depth*.43);
      outgoingLight=outgoingLight*(sandLight*(shadow+.15))+diffuseColor.rgb*vec3(.07,.175,.16);
      outgoingLight*= (1.+fine*.32)*(.18+.82*diveSun)*exp(-depth*vec3(.29,.075,.049));
      outgoingLight*=1.+focus*.28*(1.-.86*shade);
      vec4 floorSample=survey(r);
      float raised=smoothstep(.004,.075,diveWorld.y-bedHeight(floorSample));
      outgoingLight*=1.-.54*floorSample.b*(1.-raised);
      outgoingLight*=1.+raised*(.14+.67*sediment.y);
      if (footprint<.06) {
        // Coarser flecks survive once individual sand grains disappear.
        vec2 face = mat2(.8,.6,-.6,.8)*r + vec2(.7,-.4)*diveWorld.y;
        float fleck=seaNoise(31.*face);
        float resolve=1.-smoothstep(.008,.038,footprint);
        float mottling=raised*smoothstep(.40,.65,sediment.x*.35+sediment.y*.42+mix(.5,fleck,resolve)*.23);
        vec3 rockTone=mix(vec3(1.),vec3(1.81,.73,.76),mottling*(1.-smoothstep(.04,.06,footprint)));
        outgoingLight*=rockTone*(1.+(fleck-.5)*(.24+.32*raised)*resolve);
      }
      #include <opaque_fragment>
      `
    );
  };
  mat.customProgramCacheKey = () => "pacific-dive-bed";
  return mat;
}

function growthMaterial(light, fish = false) {
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  mat.onBeforeCompile = (shader) => {
    bindReefLight(shader, light);
    if (!fish) {
      shader.uniforms.leopardPose = light.leopard.pose;
      shader.uniforms.leopardTurn = light.leopard.turn;
      shader.uniforms.leopardPrint = light.leopard.print;
    }
    shader.vertexShader =
      (fish ? "attribute float tailPhase;\n" : "") +
      "uniform float diveTime; attribute vec2 diveMotion; varying vec3 diveWorld,diveNormal;\n" +
      (fish ? "" : leopardGLSL + "varying vec4 animal;\n") +
      shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `
      #include <begin_vertex>
      float h=diveMotion.x, p=diveMotion.y;
      vec3 n=normal;
      ${
        fish
          ? `
        // The bend travels toward the tail. Separate the beats within each school.
        float phase=tailPhase;
        float beat=diveTime*(7.1+.56*sin(phase))+phase-h*11.;
        transformed.z+=sin(beat)*h*.34;
        if(h>0.) n.x+=.34*n.z*(sin(beat)-11.*h*cos(beat));
      `
          : `
        animal=vec4(.57-position.x,h,position.z,-p);
        if (p<0.) {
          vec4 spine=leopardSpine(transformed.x);
          vec2 heading=spine.zw;
          mat2 turn=mat2(heading,vec2(-heading.y,heading.x));
          transformed.xz=spine.xy+turn*vec2(0.,transformed.z);
          n.xz=turn*n.xz;
          transformed=(leopardPose*vec4(transformed,1.)).xyz;
          n=mat3(leopardPose)*n;
        } else {
          transformed.x+=sin(diveTime*.95+p+h*.65)*h*.064;
          transformed.z+=cos(diveTime*.63+p+h*.8)*h*.059;
        }
      `
      }
      vec4 world=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        world=instanceMatrix*world;
        n=mat3(instanceMatrix)*n;
      #endif
      diveWorld=(modelMatrix*world).xyz;
      diveNormal=mat3(modelMatrix)*n;
      `
    );
    shader.fragmentShader = (fish ? "" : leopardSkinGLSL) + "varying vec3 diveNormal;\n" + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      float depth=max(0.,${SEA_LEVEL}-diveWorld.y);
      float transmission=exp(-depth*.29);
      vec3 n=normalize(diveNormal)*(gl_FrontFacing?1.:-1.);
      float facing=dot(n,diveRay);
      float focus=reefFocus();
      vec3 eye=normalize(cameraPosition-diveWorld);
      float edge=pow(1.-clamp(abs(dot(n,eye)),0.,1.),3.);
      ${
        fish
          ? `
        float sheen=pow(max(0.,dot(n,normalize(eye+diveRay))),23.);
        diffuseColor.rgb*=.68+.61*max(facing,0.)+.12*n.y;
        diffuseColor.rgb+=vec3(.19,.24,.21)*sheen+vec3(.054,.092,.082)*edge;
      `
          : `
        float markings=0.;
        if(animal.w>.5){
          markings=animal.w>1.5?leopardSaddles(animal):.8;
          if(animal.w>1.5) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.022,.024),markings);
          float sheen=pow(max(0.,dot(n,normalize(eye+diveRay))),18.);
          diffuseColor.rgb*=.58+.65*max(facing,0.)+.13*n.y;
          diffuseColor.rgb+=vec3(.12,.145,.14)*sheen+vec3(.044,.073,.067)*edge;
        }else{
          // Thin blades transmit a warmer band of light when seen against the sun.
          diffuseColor.rgb*=.57+.62*abs(facing)+.15*edge;
          diffuseColor.rgb+=vec3(.078,.048,.006)*max(-facing,0.)*transmission;
        }
      `
      }
      diffuseColor.rgb*=mix(vec3(.36,.62,.71),vec3(1.,1.,.88),transmission)*(.18+.82*diveSun);
      diffuseColor.rgb*=vec3(max(.11,transmission),.72+.28*transmission,1.);
      diffuseColor.rgb*=1.+focus*(.12+.33*abs(facing));
      ${
        fish
          ? ""
          : `
        if(leopardPrint && animal.w>.5){
          // A solid cap and fins separate the flank from both pale sand
          // and blue water. The print still picks its inks from the hour.
          float cap=max(smoothstep(.58,.85,n.y),smoothstep(.28,.68,markings));
          diffuseColor.rgb=mix(vec3(.045,.077,.11),vec3(.005),cap)*(.17+.83*diveSun);
        }
      `
      }`
    );
  };
  mat.customProgramCacheKey = () => (fish ? "pacific-dive-fish" : "pacific-dive-kelp");
  return mat;
}

function makeShafts(anchors, light, time, compact) {
  const data = meshData(),
    random = rng(119),
    tint = new THREE.Color(1, 1, 1);
  const stride = compact ? 5 : 4;
  for (let i = 1; i < anchors.length; i += stride) {
    const a = anchors[i],
      x = a.x + mix(-0.9, 0.9, random()),
      z = a.z + mix(-0.7, 0.7, random()),
      height = Math.min(a.depth - 0.25, 5.4);
    const start = data.position.length / 3;
    for (let j = 0; j < 7; j++) {
      const phi = (TAU * j) / 6;
      data.add(x + Math.cos(phi) * 0.21, SEA_LEVEL - 0.24, z + Math.sin(phi) * 0.21, tint, 0, i);
      data.add(x + Math.cos(phi) * 0.77, SEA_LEVEL - 0.24 - height, z + Math.sin(phi) * 0.77, tint, height, i);
      if (j) data.quad(start + j * 2 - 2, start + j * 2, start + j * 2 - 1, start + j * 2 + 1);
    }
  }
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      diveDirection: light.ray,
      diveSun: light.power,
      diveTime: time,
    },
    vertexShader: `
      attribute vec2 diveMotion; uniform vec3 diveDirection; uniform float diveTime;
      varying vec3 shaftNormal; varying vec3 shaftEye; varying vec2 shaft;
      void main(){
        shaft=diveMotion;
        vec3 p=position;
        p.xz-=diveDirection.xz*shaft.x/max(.08,diveDirection.y);
        p.x+=sin(diveTime*.72+shaft.y)*(.08+shaft.x*.04);
        shaftEye=cameraPosition-p;
        shaftNormal=normalize(normal);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }
    `,
    fragmentShader: `
      varying vec3 shaftNormal; varying vec3 shaftEye; varying vec2 shaft;
      uniform float diveSun; uniform float diveTime;
      void main(){
        float d=length(shaftEye);
        float veil=pow(abs(dot(normalize(shaftEye),normalize(shaftNormal))),2.);
        float fade=smoothstep(.1,.62,shaft.x)*exp(-shaft.x*.55-d*.22)*smoothstep(.25,1.1,d);
        float shimmering=.76+.24*sin(diveTime*1.7+shaft.y*2.1);
        float endFade=1.-smoothstep(3.4,5.1,shaft.x);
        gl_FragColor=vec4(.36,.64,.49,veil*fade*endFade*diveSun*shimmering*.135);
      }
    `,
  });
  material.forceSinglePass = true;
  return new THREE.Mesh(data.geometry(), material);
}

// Ferguson & Church (2004), eq. 4. Diameter in metres, natural sand
// coefficients and a representative submerged density ratio. This models
// the settling of individual suspended grains, not bed erosion.
export function settlingSpeed(diameter) {
  const gravity = 1.6 * 9.81;
  return (gravity * diameter ** 2) / (18 * 1.05e-6 + Math.sqrt(0.75 * gravity * diameter ** 3));
}

function makeDrift(time, compact, floor) {
  const count = compact ? 64 : 136,
    random = rng(11992),
    near = compact ? 72 : 180,
    positions = new Float32Array((count + near) * 3),
    settling = new Float32Array(count + near),
    geometry = new THREE.BufferGeometry(),
    material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { diveTime: time, diveSurface: { value: SEA_LEVEL }, reefFloor: { value: floor.chart }, floorMapping: { value: floor.mapping } },
      vertexShader: `
        ${reefFloorGLSL}
        uniform float diveTime,diveSurface;
        attribute float settling;
        varying float fleck;
        void main(){
          vec3 world=position+vec3(sin(diveTime*.17+position.z*.8),sin(diveTime*.12+position.x*.21)*.3,cos(diveTime*.13+position.x*.71))*.17;
          vec3 offset=mod(world-cameraPosition+6.,12.)-6.;
          vec3 p=cameraPosition+offset;
          vec4 view=viewMatrix*vec4(p,1.);
          float d=length(offset);
          fleck=(1.-smoothstep(3.2,5.6,d))*smoothstep(.45,1.05,d)*smoothstep(.06,.35,diveSurface-p.y);
          // Short gusts lift fine material into the lowest 20 cm. Integrate
          // vertical fall analytically between pulses, with a near-bed surge.
          if(settling>0.) {
            float age=mod(diveTime+position.y,6.);
            float fall=settling*age;
            float height=.20*(1.-exp(-age*6.))-fall;
            vec2 along=mod(position.xz-cameraPosition.xz+2.,4.)-2.;
            float surge=sin(diveTime*1.0472+.45*position.z)*.13;
            vec2 xz=cameraPosition.xz+along+vec2(.28,1.)*surge;
            vec4 bottom=survey(xz);
            float bedLevel=bedHeight(bottom);
            vec3 sandPos=vec3(xz.x,bedLevel+max(0.,height),xz.y);
            view=viewMatrix*vec4(sandPos,1.);
            fleck=step(.999,bottom.a)*(1.-bottom.b)*(1.-smoothstep(.7,1.76,length(along)))*smoothstep(.01,.046,height)
              *(1.-smoothstep(5.,6.,age))*(1.-smoothstep(1.4,2.8,cameraPosition.y-bedLevel));
          }
          gl_Position=projectionMatrix*view;
          gl_PointSize=settling>0.?clamp(.88/max(.45,-view.z),1.,1.9):clamp(4./max(1.,-view.z),1.,3.);
        }
      `,
      fragmentShader: `
        varying float fleck;
        void main(){ gl_FragColor=vec4(.50,.57,.47,(1.-smoothstep(.05,.48,length(gl_PointCoord-.5)))*fleck*.30); }
      `,
    });
  for (let i = 0; i < count; i++) {
    positions[i * 3] = mix(-5.6, 5.6, random());
    positions[i * 3 + 1] = mix(-3.1, 2.9, random());
    positions[i * 3 + 2] = mix(-5.6, 5.6, random());
  }
  for (let i = count; i < count + near; i++) {
    positions[i * 3] = 4 * random();
    positions[i * 3 + 1] = 6 * random();
    positions[i * 3 + 2] = 4 * random();
    settling[i] = settlingSpeed(mix(0.00013, 0.00044, random()));
  }
  geometry.setAttribute("settling", new THREE.BufferAttribute(settling, 1));
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  return new THREE.Points(geometry, material);
}

export function createPacificUnderwater(root, { bedAt, excluded, compact = false, palms }) {
  const habitat = new THREE.Group();
  habitat.name = "Pacific reef, below the surface";
  habitat.visible = false;
  habitat.userData.walk = "through";
  root.add(habitat);
  const time = { value: 0 };
  const leopard = {
    pose: { value: new THREE.Matrix4() },
    turn: { value: 0 },
    active: { value: false },
    print: { value: false },
    rotation: new THREE.Euler(),
  };
  const light = {
    leopard,
    time,
    caustics: causticUniforms(),
    ray: { value: new THREE.Vector3(0, 1, 0) },
    power: { value: 0 },
    direction: { value: new THREE.Vector3(0, 1, 0) },
  };
  const swimmer = new Map();
  const color = new THREE.Color(0x345f58),
    twilight = new THREE.Color(0x0a2028),
    midday = new THREE.Color(0x345f58);
  const transform = new THREE.Object3D();
  const lastEye = new THREE.Vector3(Infinity, Infinity, Infinity);
  let plants = [],
    fish = null,
    school = null,
    drift,
    dirty = true,
    depth = 0,
    floor = null,
    surface = null,
    lastClock = null,
    visibility = 0;
  // The underside reuses the bed survey and light. Hold the uniforms
  // across a rebuild so a swimmer never samples a retired chart.
  const reflectedBed = {
    reefFloor: { value: null },
    floorMapping: { value: new THREE.Vector4() },
    diveTime: light.time,
    diveSun: light.power,
    diveRay: light.ray,
    ...light.caustics,
  };
  function retire() {
    reflectedBed.reefFloor.value = null;
    for (const object of [...habitat.children]) {
      if (object.isInstancedMesh) object.dispose();
      object.geometry.dispose();
      object.material.dispose();
      habitat.remove(object);
    }
  }
  function add(object) {
    object.userData.walk = "through";
    object.userData.noContactOcclusion = true;
    object.castShadow = false;
    habitat.add(object);
    return object;
  }
  // Divide the survey and growth across approach frames. Keep the live reef
  // intact until the replacement is complete, even if the floor is recaptured.
  let pending = null;
  let warm = false,
    stand = null;
  function* breed() {
    const anchors = holdfasts(bedAt, excluded, compact);
    const floor = yield* makeBed(bedAt, excluded, compact, anchors);
    yield;
    const canopy = canopyField(anchors, compact);
    const visitor = warm && anchors.length ? leopardBody(compact) : null;
    if (visitor) yield;
    const growth = anchors.length ? yield* kelpGeometry(anchors, compact, canopy, visitor) : null;
    yield;
    retire();
    plants = anchors;
    reflectedBed.reefFloor.value = floor.chart;
    reflectedBed.floorMapping.value.copy(floor.mapping);
    const bed = add(new THREE.Mesh(floor.geometry, bedMaterial(light, floor, canopy)));
    bed.geometry.addEventListener("dispose", () => {
      floor.chart.dispose();
      canopy.texture.dispose();
    });
    bed.receiveShadow = true;
    stand = null;
    leopard.active.value = false;
    leopard.passing = false;
    leopard.dx = Infinity;
    if (growth) {
      stand = add(new THREE.Mesh(growth, growthMaterial(light)));
      add(makeShafts(plants, light, time, compact)).renderOrder = 2;
    }
    const random = rng(87633);
    function stock(orange, count) {
      const mesh = add(new THREE.InstancedMesh(fishGeometry(orange), growthMaterial(light, true), count));
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      const pool = plants.filter(({ depth }) => depth > 2);
      const closeReef = [
        [-4.8, -41],
        [-1.7, -40.9],
        [14.8, -42.6],
        [13.8, -40.8],
        [-5.1, -69.8],
        [-6.8, -70.7],
      ];
      const tracks = Array.from({ length: count }, (_, i) => {
        const a = pool[Math.floor((i * pool.length) / count)];
        const [x, z] = (orange && closeReef[i]) || [a?.x ?? -4, a?.z ?? -40];
        return {
          x,
          z,
          phase: random() * TAU,
          radius: mix(0.45, 1.32, random()),
          depth: mix(0.82, 1.78, random()) + (orange && i >= 4 ? Math.max(0, SEA_LEVEL - (bedAt(x, z)?.height ?? SEA_LEVEL) - 2) * 0.87 : 0),
          size: orange ? mix(0.82, 1.18, random()) : mix(0.43, 0.59, random()),
        };
      });
      // Keep each beat on its fish when draw order changes. No per-frame uploads.
      mesh.geometry.setAttribute(
        "tailPhase",
        new THREE.InstancedBufferAttribute(
          Float32Array.from(tracks, (a) => a.phase),
          1
        )
      );
      return { mesh, tracks, orange };
    }
    fish = stock(true, compact ? 6 : 10);
    school = stock(false, compact ? 12 : 21);
    drift = add(makeDrift(time, compact, floor));
    drift.frustumCulled = false;
    dirty = false;
    lastClock = null;
  }
  // Walk already requests frames. Spend a small amount of each approach
  // frame here and finish synchronously if the eye crosses early. No extra
  // timer runs while paused and there is nothing to cancel on page hide.
  function advanceBuild(sliced) {
    pending ??= breed();
    const until = sliced ? performance.now() + 1.5 : 0;
    do {
      if (pending.next().done) {
        pending = null;
        return;
      }
    } while (!sliced || performance.now() < until);
  }
  return {
    color,
    reflectedBed,
    createSwimStroke: (body) => createSwimStroke(body, palms),
    // Only the two native primitives with arm weights enter the lens.
    // Leave shared source materials and the other avatar's pose alone.
    dressSwimmer(body) {
      const saved = [];
      body.traverseVisible((mesh) => {
        if (!mesh.isMesh) return;
        const source = mesh.material;
        saved.push([mesh, source]);
        if (mesh.name === "SiruiEyelids" || (source.name !== "skin" && source.name !== "Sirui shirt")) {
          mesh.visible = false;
          return;
        }
        if (!swimmer.has(source.name)) swimmer.set(source.name, swimmerMaterial(light));
        mesh.material = swimmer.get(source.name);
        mesh.material.color.copy(source.color);
      });
      return () => {
        for (const [mesh, source] of saved) {
          mesh.material = source;
          mesh.visible = true;
        }
      };
    },
    refreshBed() {
      pending = null;
      dirty = true;
    },
    view(column, { seconds, eye, approaching = false, sunDirection, daylight = 0.8, season = 0.5, dateKey, look }) {
      const wet = Boolean(column?.submerged);
      const summer = leopardSeason(dateKey);
      if (summer !== warm) {
        warm = summer;
        pending = null;
        dirty = true;
      }
      if (habitat.visible && !wet && fish) {
        // A new dive may start on the other side of the reef.
        for (const stock of [fish, school]) {
          for (const track of stock.tracks) {
            track.passing = false;
            track.lift = 0;
            track.dx = Infinity;
          }
        }
        lastClock = null;
        leopard.passing = false;
        leopard.dx = Infinity;
        leopard.active.value = false;
      }
      habitat.visible = wet;
      depth = column?.depth ?? 0;
      floor = column?.floor ?? null;
      surface = column?.surface ?? null;
      if (dirty && (wet || approaching)) advanceBuild(!wet);
      if (!wet) return false;
      leopard.print.value = look === "silkscreen";
      if (sunDirection) light.direction.value.copy(sunDirection);
      light.power.value = clamp(daylight * (0.46 + light.direction.value.y * 0.72), 0.035, 1);
      // Air-to-water refraction at the mean surface, pointing back to the sun.
      const ray = light.ray.value
        .copy(light.direction.value)
        .normalize()
        .multiplyScalar(1 / WATER_IOR);
      ray.y = Math.sqrt(Math.max(0, 1 - ray.x * ray.x - ray.z * ray.z));
      time.value = seconds;
      if (seconds !== lastClock || (eye ? !lastEye.equals(eye) : Number.isFinite(lastEye.x))) {
        swim(fish, seconds, eye, transform, bedAt, excluded);
        swim(school, seconds, eye, transform, bedAt, excluded);
        if (stand?.geometry.userData.plantIndices) {
          const g = stand.geometry;
          const near = !eye || (Math.abs(eye.x - 1.2) < 19 && Math.abs(eye.z + 33.55) < 17);
          leopard.active.value = near && moveLeopard(leopard, seconds, eye, bedAt, excluded);
          if (!near) {
            leopard.passing = false;
            leopard.dx = Infinity;
          }
          g.setDrawRange(0, leopard.active.value ? g.index.count : g.userData.plantIndices);
        }
        if (eye) lastEye.copy(eye);
        else lastEye.set(Infinity, Infinity, Infinity);
        lastClock = seconds;
      }
      drift.material.uniforms.diveSurface.value = surface;
      visibility = mix(7.5, 11.8, season) * mix(0.78, 1, daylight);
      // The red end of the spectrum fades fastest. Keep the background and
      // the last visible metre of fog at precisely the same radiance.
      const sun = clamp(light.direction.value.y * 1.8, 0, 1);
      color.copy(twilight).lerp(midday, daylight * (0.19 + 0.81 * sun));
      color.r *= (1 + 1.4 * (1 - sun) * daylight) * Math.exp(-depth * 0.55);
      color.g *= Math.exp(-depth * 0.13);
      color.b *= Math.exp(-depth * 0.069);
      return true;
    },
    visibility: () => visibility,
    evidence: () => ({
      submerged: habitat.visible,
      depth,
      floor,
      surface,
      visibility,
      compact,
      kelp: plants.length,
      sampledRock: plants.filter(({ sampledRock }) => sampledRock).length,
      garibaldi: fish?.tracks.length ?? 0,
      silverFish: school?.tracks.length ?? 0,
      leopard: leopard.active.value,
      draws: habitat.visible ? habitat.children.length : 0,
      seconds: lastClock,
    }),
    dispose() {
      pending = null;
      retire();
      for (const material of swimmer.values()) material.dispose();
      swimmer.clear();
      habitat.removeFromParent();
    },
  };
}

// The same displaced triangles face the swimmer from below. Keeping the
// underside in its own small program leaves the surface look and its warmup
// intact. Snell's window transmits a sky approximation through the water.
export function createDiveSurface({ time, reflectedBed, surfaceUniforms, surfaceShader, seaLight, origin, tint }) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      pacificTime: time,
      diveTint: { value: tint },
      diveOpenSwell: { value: 1 },
      diveLight: seaLight.seaSunColor,
      diveSkySun: seaLight.seaSunDirection,
      ...surfaceUniforms,
      ...reflectedBed,
    },
    vertexShader: `
      uniform float pacificTime, diveOpenSwell;
      varying vec3 divePoint, diveNormal;
      ${oceanFieldGLSL}
      ${surfaceShader}
      void main(){
        vec3 displacement, tx, tz; float variance;
        oceanField(position.xz,pacificTime,1.1,displacement,tx,tz,variance);
        displacement*=diveOpenSwell;
        diveNormal=mix(vec3(0.,1.,0.),normalize(cross(tz,tx)),diveOpenSwell);
        ${surfaceShader ? "float wave; vec4 swash=coastalSurfAt((modelMatrix*vec4(position,1.)).xz,wave); displacement=mix(displacement,vec3(0.,swash.r,0.),wave);" : ""}
        divePoint=(modelMatrix*vec4(position+displacement,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(divePoint,1.);
      }
    `,
    fragmentShader: `
      uniform float pacificTime;
      uniform vec3 diveTint,diveLight,diveSkySun;
      varying vec3 divePoint, diveNormal;
      ${surfaceShader}
      ${reefFocusGLSL}
      ${reefFloorGLSL}
      void main(){
        ${surfaceShader ? "if (coastalPool(divePoint.xz)) discard; float wave; vec4 swash=coastalSurfAt(divePoint.xz,wave); if(wave>.995 && swash.g<.008) discard;" : ""}
        vec3 ray=normalize(divePoint-cameraPosition);
        vec3 waveNormal=normalize(diveNormal);
        waveNormal*=waveNormal.y<0.?-1.:1.;
        vec2 s=divePoint.xz;
        // Keep the same wind-turned crests above and below the wave.
        // The first two ripple wavelengths set the size of the bends.
        vec2 p=s-oceanWindOrigin;
        vec2 bendScale=vec2(seaCausticWave[0].z,seaCausticWave[1].z) / 6.2831853;
        vec2 rotated=vec2(.8*p.x-.6*p.y,.6*p.x+.8*p.y);
        vec2 shift=vec2(seaNoise(p*bendScale.x),seaNoiseCell(rotated*bendScale.y, uvec2(41u)))*7.8;
        vec2 slope = vec2(0.);
        float unresolved = 0.;
        for (int i = 0; i < 5; i++) {
          vec4 w = seaCausticWave[i], h = seaCausticShape[i];
          vec2 dir = oceanTurn(w.xy);
          float phase = w.z * dot(dir, p) - w.w*diveTime + h.y + dot(shift,h.zw);
          float footprint = length(vec2(dFdx(phase),dFdy(phase)));
          float weight = 1. - smoothstep(.3,2.,footprint);
          slope += dir * (h.x/w.z) * cos(phase) * weight;
          float along = dot(dir,ray.xz) * (h.x/w.z);
          unresolved += along * along * (1. - weight * weight);
        }
        // Five bands share the slope energy of the former three (.43 * sqrt(3/5)).
        waveNormal=normalize(waveNormal-vec3(slope.x,0.,slope.y)*.333);
        float cosine=clamp(dot(ray,waveNormal),0.,1.);
        // Blend the sunlit window over the range of facet tilts left inside
        // this pixel. The two finest bands contribute roughness only.
        const float eta = ${windGLSLFloat(WATER_IOR)};
        float critical = sqrt(1.-1./(eta*eta));
        // All bands have equal steepness. Approximate the last two
        // as an orthogonal pair, keeping a narrow edge in the shallows.
        float steepness=seaCausticShape[0].x/seaCausticWave[0].z;
        float spread=.39*sqrt(unresolved+steepness*steepness*dot(ray.xz,ray.xz));
        float window=smoothstep(critical-spread,critical+spread+.01,cosine);
        vec3 airRay=refract(ray,-waveNormal,eta);
        vec3 sky=mix(vec3(.39,.47,.44),vec3(.28,.43,.60),clamp(airRay.y,0.,1.));
        float lightEnergy=clamp(length(diveLight)*.22,.018,1.);
        float glimmer=pow(max(dot(airRay,normalize(diveSkySun)),0.),150.)*.42*lightEnergy;
        float mottling=.83+.17*sin(s.x*2.6+cos(s.y*3.2+pacificTime*.7))*sin(s.y*4.3+pacificTime*.9);
        float path=length(divePoint-cameraPosition);
        float sunHeight=smoothstep(.02,.65,diveSkySun.y);
        sky*=mix(vec3(1.,.56,.38),vec3(1.),sunHeight)*(.3+.7*sunHeight);
        // Outside Snell's window a tilted facet reflects the shallows.
        // Project to the bed below the facet, then correct for the local slope.
        vec3 reflected = reflect(ray,waveNormal);
        float down = max(.08,-reflected.y);
        vec4 startCell = survey(s);
        float reach = clamp((divePoint.y-bedHeight(startCell)) / down,0.,12.);
        vec2 first = s + reflected.xz * reach;
        vec4 chart = survey(first);
        float corrected = clamp((divePoint.y-bedHeight(chart)) / down,0.,12.);
        vec2 hit = s + reflected.xz * corrected;
        vec4 floorSample = survey(hit);
        float height = bedHeight(floorSample);
        float error = abs(divePoint.y - down * corrected - height);
        float visibility = smoothstep(.04,.42,-reflected.y) * (1.-smoothstep(4.,10.,corrected));
        visibility *= smoothstep(.92,1.,startCell.a * chart.a * floorSample.a) * (1.-smoothstep(.14,.85,error));
        vec2 uv = (hit - floorMapping.xy)*floorMapping.zw;
        visibility *= smoothstep(.0,.03,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
        // Evaluate derivatives across the whole quad before dropping a
        // hidden reflection. A dry chart cell must never reflect as sand.
        float focus = reefFocusAt(vec3(hit.x,height,hit.y), visibility);
        vec3 water = diveTint*(.78+.57*mottling);
        vec3 sand = vec3(.214,.282,.228) * (.07 + .93*diveSun) * (1.+.46*focus) * (1.-.47*floorSample.b);
        water = mix(water,sand,visibility*exp(-corrected*vec3(.46,.126,.1)));
        vec3 overhead=mix(water,sky*lightEnergy,window*.83)+glimmer*window;
        gl_FragColor=vec4(mix(diveTint,overhead,exp(-path*vec3(.46,.126,.1))),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  bindOceanWind(material, origin);
  return material;
}
