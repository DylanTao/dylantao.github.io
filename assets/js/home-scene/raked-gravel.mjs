import * as THREE from "../three.module.min.js";

// Raked gravel for the sunken tea garden (W19 in docs/todo.md). Sirui, December 11, on the November
// 21 painting the garden was built from: "the Japanese garden is a lot nicer from the image design
// we have". In the painting the floor is raked around a single stone; in the house file it is a
// plain 13 mm bed (`kitchen_garden__honed travertine`, bin/coastal_garden_refuge.py). This lays a
// raked surface a millimetre above that bed, where the deck does not cover it: straight rake lines
// along the bay, and rings that close around the stone and the maple's planter, the way a karesansui
// is raked around whatever stands in it.
//
// Web metres. The bed's top is at y -1.025 over x -8.416..-5.464, z 3.43..6.286.
export const BED = Object.freeze({ minX: -8.416, maxX: -5.464, minZ: 3.43, maxZ: 6.286, top: -1.025 });
export const OLD_BED = "kitchen_garden__honed travertine";
// One stone, set in the open gravel in front of the deck, midway between the deck's edge and the
// window wall, where both landings look across it. `height` is the vertical scale of the egg it is
// split from: its top stands about 11 cm out of the gravel.
export const STONE = Object.freeze({ x: -6.58, z: 3.79, radius: 0.14, height: 0.15 });
// The maple's planter (garden-maple.mjs), toward the window's north end, in the window's light;
// `radius` is its rim's.
export const PLANTER = Object.freeze({ x: -6.0, z: 3.82, radius: 0.172 });
// The rake rings each thing that stands in the gravel; where two sets of rings meet, the nearer wins.
export const RINGED = Object.freeze([STONE, PLANTER]);
// `clear`: the flat margin the rake leaves around a thing before its first ring.
export const RAKE = Object.freeze({ spacing: 0.032, depth: 0.0055, rings: 3, clear: 0.012 });

const fract = (v) => v - Math.floor(v);
const smoothstep = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// A small integer hash for the grain: stable, no Math.random, so every visit rakes the same garden.
function hash(x, y) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

// The rake's height at a point of the bed, in metres above its lowest groove: straight lines across
// the bay's depth (along x), and around each ringed thing `rings` grooves that follow its edge. Where
// the rings end, the straight lines stop against the outermost one, as a raked line stops at a border.
export function rakeHeight(x, z, ringed = RINGED, rake = RAKE) {
  let edge = Infinity;
  for (const thing of ringed) {
    const ex = x - thing.x,
      ez = z - thing.z;
    edge = Math.min(edge, Math.sqrt(ex * ex + ez * ez) - thing.radius - rake.clear);
  }
  const reach = rake.rings * rake.spacing;
  const ridge = (phase) => 0.5 + 0.5 * Math.cos(2 * Math.PI * phase);
  const straight = ridge((z - BED.minZ) / rake.spacing);
  const ring = ridge(edge / rake.spacing);
  // Inside the rings, and a half groove of transition where the last ring meets the straight lines.
  const w = 1 - smoothstep(reach - 0.5 * rake.spacing, reach + 0.25 * rake.spacing, edge);
  return rake.depth * (edge < 0 ? 0 : w * ring + (1 - w) * straight);
}

// The textures: a colour map with the gravel's grain and the rake's light and shade, and a
// tangent-space normal map of the grooves, both covering the whole bed. `size` texels a side.
export function rakedGravelData(size = 768) {
  const width = BED.maxX - BED.minX,
    depth = BED.maxZ - BED.minZ;
  const height = new Float32Array(size * size);
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      // u runs along +x; v runs toward -z (a plane laid face up turns its +y into -z).
      const x = BED.minX + ((i + 0.5) / size) * width;
      const z = BED.maxZ - ((j + 0.5) / size) * depth;
      // Grain: each stone of gravel about 3 mm, a fraction of a millimetre proud of its neighbours.
      height[j * size + i] = rakeHeight(x, z) + 0.0004 * (hash(i >> 1, j >> 1) - 0.5);
    }
  const colour = new Uint8Array(size * size * 4);
  const normal = new Uint8Array(size * size * 4);
  const dx = width / size,
    dz = depth / size;
  const at = (i, j) => height[Math.min(size - 1, Math.max(0, j)) * size + Math.min(size - 1, Math.max(0, i))];
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const k = j * size + i;
      // Slopes along u (+x) and v (-z).
      const su = (at(i + 1, j) - at(i - 1, j)) / (2 * dx);
      const sv = (at(i, j + 1) - at(i, j - 1)) / (2 * dz);
      const length = Math.sqrt(su * su + sv * sv + 1);
      normal[k * 4] = Math.round((-su / length) * 127.5 + 127.5);
      normal[k * 4 + 1] = Math.round((-sv / length) * 127.5 + 127.5);
      normal[k * 4 + 2] = Math.round((1 / length) * 127.5 + 127.5);
      normal[k * 4 + 3] = 255;
      // Pale granite gravel (shirakawa-suna): the ridges catch a little more light than the grooves,
      // and each grain is a touch lighter or darker than the next.
      const ridge = height[k] / RAKE.depth;
      const grain = hash(i >> 1, (j >> 1) + 7919) - 0.5;
      const v = 0.78 + 0.06 * ridge + 0.09 * grain;
      colour[k * 4] = Math.round(255 * Math.min(1, v * 0.99));
      colour[k * 4 + 1] = Math.round(255 * Math.min(1, v * 0.97));
      colour[k * 4 + 2] = Math.round(255 * Math.min(1, v * 0.92));
      colour[k * 4 + 3] = 255;
    }
  return { size, colour, normal };
}

// The planes a field stone has split along: a broad top tilted a little toward the window, and broken
// sides. Each is a direction out of the stone and how far from its middle the split runs (unit egg).
const SPLITS = [
  [0.12, 1, -0.16, 0.7],
  [0.9, 0.45, 0.25, 0.8],
  [-0.75, 0.55, 0.35, 0.78],
  [0.15, 0.35, -1, 0.82],
  [-0.35, 0.25, 0.95, 0.85],
  [0.65, 0.2, -0.75, 0.86],
  [-0.9, 0.2, -0.35, 0.84],
].map(([x, y, z, d]) => {
  const n = Math.sqrt(x * x + y * y + z * z);
  return [x / n, y / n, z / n, d];
});

// A weathered granite stone: a lumpy egg split along those planes, so it has faces and worn edges
// rather than a dome's even curve, set a third of its height into the gravel. Its footprint stays
// near round, so the rings can follow it.
export function stoneGeometry() {
  const geometry = new THREE.SphereGeometry(1, 40, 24);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const lump = 1 + 0.05 * Math.sin(3 * p.getX(i) + 1.3) * Math.cos(2.5 * p.getZ(i) - 0.4) + 0.03 * Math.sin(5 * p.getZ(i) + 2 * p.getY(i) + 0.7);
    let x = p.getX(i) * lump,
      y = p.getY(i) * lump,
      z = p.getZ(i) * lump;
    for (const [nx, ny, nz, d] of SPLITS) {
      const over = x * nx + y * ny + z * nz - d;
      if (over > 0) {
        x -= over * nx;
        y -= over * ny;
        z -= over * nz;
      }
    }
    p.setXYZ(i, x * STONE.radius, Math.max(y, -0.3) * STONE.height, z * STONE.radius);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// Lays the raked surface and the stone. `material(color, extra)` is the scene's shared factory
// (controller.mjs); like the rest of the garden, both join the "exterior" installation group, so
// the lantern lights them. The original bed stays underneath: it still carries the Walk sole.
export function createRakedGravel({ room, material: makeMaterial, size = 768 }) {
  const old = room.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(OLD_BED));
  if (!old) return null;
  const material = (color, extra = {}) => makeMaterial(color, { ...extra, userData: { ...extra.userData, installationGroup: "exterior" } });
  const data = rakedGravelData(size);
  const texture = (bytes, srgb) => {
    const t = new THREE.DataTexture(bytes, data.size, data.size, THREE.RGBAFormat);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  };
  const map = texture(data.colour, true);
  const normalMap = texture(data.normal, false);
  // Names the heat look reads as stone (deferred/thermal-world.mjs).
  const gravel = material(0xffffff, {
    name: "raked gravel travertine",
    map,
    normalMap,
    roughness: 0.96,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const granite = material(0x86817a, { name: "weathered granite cut stone", roughness: 0.9 });
  const width = BED.maxX - BED.minX,
    depth = BED.maxZ - BED.minZ;
  const plane = new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2);
  const surface = new THREE.Mesh(plane, gravel);
  surface.name = "tea-garden-raked-gravel";
  surface.position.set((BED.minX + BED.maxX) / 2, BED.top + 0.001, (BED.minZ + BED.maxZ) / 2);
  const stone = new THREE.Mesh(stoneGeometry(), granite);
  stone.name = "tea-garden-raking-stone";
  stone.position.set(STONE.x, BED.top, STONE.z);
  stone.rotation.y = 0.6;
  for (const object of [surface, stone]) {
    object.receiveShadow = true;
    object.castShadow = object === stone;
    // Out of the baked static light (static-triangle-index.mjs skips dynamic objects), as the gym's
    // equipment is; the bed underneath already stands for this floor in it.
    Object.assign(object.userData, { dynamic: true, fixedMaterial: true, walk: "through" });
    room.add(object);
  }
  return {
    surface,
    stone,
    dispose() {
      for (const object of [surface, stone]) {
        room.remove(object);
        object.geometry.dispose();
      }
      for (const thing of [map, normalMap, gravel, granite]) thing.dispose();
    },
  };
}
