import * as THREE from "../three.module.min.js";

// The land past the modelled world (Sirui, 2026-10-19: "the seprate bewteen nearby and far away
// sceene can be better blended"). The house's coast ends: the mainland and the hinterland stop at
// their meshes, the camera's far plane cuts them at 300 to 430 m, and the haze used to dissolve
// everything past 180 m into a sky whose lower half was open sea in every direction, so the mesa
// ended in a flat sea-coloured wall with a hard line at the horizon.
//
// The far field is the same land at low resolution, ray-marched inside the sky dome behind
// everything the scene draws (atmosphere.mjs atmoBackground), so the land continues to the true
// horizon with parallax as the camera moves, the haze composite (haze.mjs) can dissolve the modelled
// land into it instead of into sea, and the reflections' capture sees it too. Two height sources:
//
// - Near, the modelled land itself: the mainland and the hinterland are drawn once from above into a
//   half-float target (2.2 m cells over 1.4 by 1.0 km), their top surface's height and kind, and
//   their planting's canopy height in a second target, so the far field matches what the scene
//   draws to the centimetre where the two overlap. Empty cells there are sea.
// - Far, a 320 x 320 map over 64 km generated on the CPU in short tasks, its cells growing with
//   distance (x = S u|u|): the hinterland's own regional surface (bin/coastal_hinterland.py
//   base_height, ported exactly) continued past its edges, with the coast continued north and south.
//
// Units are metres; x is north, z east (inland), y up, the sea at y = -7.35.

export const FAR_SEA_LEVEL = -7.35;
// The far map: S metres to each side of the house, N texels across.
export const FAR_MAP = Object.freeze({ extent: 32000, size: 320 });
// The near capture's rectangle (world x and z) and its texels, covering the hinterland and its sea.
export const FAR_NEAR = Object.freeze({ minX: -680, maxX: 740, minZ: -330, maxZ: 700, width: 640, height: 464 });
// The hinterland's extent (bin/coastal_hinterland.py EXTENT): past it the far map takes over.
const HINTERLAND = { minX: -660, maxX: 720, maxZ: 660 };

// ── The hinterland's regional surface, ported from bin/coastal_hinterland.py ──────────────────────
// Blender coordinates there: X north, Y west (toward the sea), Z up; here X = x and Y = -z.
const bell = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function hash(ix, iy, seed) {
  const v = Math.sin(ix * 127.1 + iy * 311.7 + seed * 74.7 + 13.1) * 43758.5453;
  return v - Math.floor(v);
}
function valueNoise(x, y, seed) {
  const ix = Math.floor(x),
    iy = Math.floor(y),
    fx = x - ix,
    fy = y - iy,
    ux = fx * fx * (3 - 2 * fx),
    uy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy, seed),
    b = hash(ix + 1, iy, seed),
    c = hash(ix, iy + 1, seed),
    d = hash(ix + 1, iy + 1, seed);
  return (a * (1 - ux) + b * ux) * (1 - uy) + (c * (1 - ux) + d * ux) * uy;
}
const C61 = Math.cos(0.61),
  S61 = Math.sin(0.61);
export function fbm(x, y, octaves = 4, seed = 0) {
  let total = 0,
    amplitude = 0.5,
    norm = 0;
  for (let octave = 0; octave < octaves; octave++) {
    total += amplitude * valueNoise(x, y, seed + octave * 17);
    norm += amplitude;
    [x, y] = [(C61 * x - S61 * y) * 2.03 + 31.7, (S61 * x + C61 * y) * 2.03 - 11.3];
    amplitude *= 0.5;
  }
  return total / norm;
}
function mainlandDistance(X, Y) {
  const dx = Math.max(-36 - X, X - 76, 0),
    dy = Math.max(-32 - Y, 0);
  return Math.hypot(dx, dy);
}
// base_height(X, Y): the coastal mesa's terraces, the north mesa, the cove's backshore, the headland
// crown, the long hill inland and the drainage, exactly as the hinterland's mesh was built from it.
export function hinterlandBaseHeight(X, Y) {
  const inland = Math.max(0, 6 - Y);
  let h = 9.6 + 1.6 * (1 - Math.exp(-inland / 70)) + 0.006 * Math.max(0, inland - 90);
  const scarp1 = -205 + 26 * Math.sin(X / 140 + 0.6) + 10 * Math.sin(X / 47),
    scarp2 = -385 + 30 * Math.sin(X / 170 + 2.1) + 12 * Math.sin(X / 61);
  h += 6.5 * smooth(scarp1 + 14, scarp1 - 14, Y) + 7.5 * smooth(scarp2 + 16, scarp2 - 16, Y);
  const north = smooth(96, 215, X);
  h += 14.5 * north * (1 - 0.3 * smooth(-200, -520, Y));
  h -= 3.6 * bell(X, -80, 26) * bell(Y, -4, 40);
  h += 5.5 * bell(X, -126, 34) * bell(Y, 26, 26);
  h += 3 * bell(X, -332, 40) * bell(Y, 52, 40);
  const c = Math.cos((32 * Math.PI) / 180),
    s = Math.sin((32 * Math.PI) / 180),
    u = c * (X + 210) + s * (Y + 445),
    v = -s * (X + 210) + c * (Y + 445);
  h += 66 * Math.exp(-((u / 240) ** 2) - (v / 105) ** 2) * (0.85 + 0.3 * fbm(X / 60, Y / 60, 3, 4));
  h += 24 * Math.exp(-(((X + 20) / 160) ** 2) - ((Y + 570) / 80) ** 2);
  h += 1.8 * (fbm(X / 130, Y / 130, 4, 1) - 0.5);
  h += 0.5 * (fbm(X / 26, Y / 26, 3, 2) - 0.5);
  const rill = 1 - Math.abs(2 * fbm(X / 34, Y / 22, 3, 3) - 1);
  h -= 0.9 * rill ** 6 * smooth(40, 90, mainlandDistance(X, Y));
  h += 0.7 * (fbm(X / 7.5, Y / 7.5, 3, 31) - 0.5) * smooth(6, 20, mainlandDistance(X, Y));
  return h;
}

// ── The land past the hinterland ─────────────────────────────────────────────────────────────────
// How far a point lies outside the hinterland's extent (0 inside).
export function outsideHinterland(x, z) {
  const dx = Math.max(HINTERLAND.minX - x, x - HINTERLAND.maxX, 0),
    dz = Math.max(z - HINTERLAND.maxZ, 0);
  return Math.hypot(dx, dz);
}
// The cliff foot's z along the coast: the hinterland's own coast ends at z -11 (south, x -660) and
// -12.6 (north, x 720); past them the shore keeps its line, drifting west to the north as the
// Torrey Pines bluffs do and easing into a long bay to the south.
export function coastLine(x) {
  if (x >= 720) return -12.6 - 0.035 * (x - 720) - 260 * smooth(3000, 14000, x) - 0.12 * Math.max(0, x - 14000);
  if (x <= -660) return -11 - 0.02 * (-660 - x) - 140 * bell(x, -2300, 900) * smooth(-660, -1200, x) + 90 * smooth(-3000, -9000, x);
  return -11 - 1.6 * smooth(-660, 720, x);
}
// The regional surface's height (world y) at any point, sea included (below FAR_SEA_LEVEL).
export function regionalHeight(x, z) {
  const outside = outsideHinterland(x, z),
    w = smooth(0, 500, outside);
  let h = hinterlandBaseHeight(x, -z);
  if (w > 0) {
    // Inland the mesa keeps rising toward the higher terraces of University City, gently rolling.
    const inland = Math.max(0, z);
    h += w * (62 * smooth(600, 6500, inland) + 16 * (fbm(x / 1100, z / 1100, 3, 41) - 0.5) + 5 * (fbm(x / 260, z / 260, 3, 43) - 0.5));
  }
  // The shore: a cliff face rising from below the sea over 30 m inland of the coast line.
  const coast = z - coastLine(x);
  if (coast < 30)
    h = coast < 0 ? FAR_SEA_LEVEL - 4 - Math.min(-coast, 400) * 0.02 : FAR_SEA_LEVEL - 4 + (h - FAR_SEA_LEVEL + 4) * smooth(0, 30, coast);
  return h;
}
// Chaparral cover (0 bare soil and sand to 1 dense scrub) and bare rock, for the far map's shading.
export function regionalCover(x, z, h) {
  const scrub = smooth(0.38, 0.7, fbm(x / 140, z / 140, 3, 7)) * 0.75 + 0.25 * smooth(0.45, 0.75, fbm(x / 33, z / 33, 2, 9));
  const coast = z - coastLine(x),
    bluff = coast > 0 && coast < 45 ? 1 - smooth(10, 45, coast) : 0;
  return { scrub: h > FAR_SEA_LEVEL ? scrub * (1 - bluff) : 0, rock: bluff };
}

// Profile at either end of the house, sampled from cliff_surface and
// top_height in bin/coastal_landscape.py. The eight rows the collision grid
// spends on beach and open water carry the undercut, shelving foot and lip.
// Each pair is [height, inland position] in metres.
const southSeam = [
  [-7.6, -13],
  [-6.8, -6.4],
  [-5, -6.2],
  [-3, -5.4],
  [-1, -4.7],
  [1, -5],
  [4, -4.9],
  [7.1, -4.9],
];
const northSeam = [
  [-7.6, -16],
  [-6.8, -7.6],
  [-5, -7.5],
  [-3, -6.2],
  [-1, -6.6],
  [1, -6.3],
  [4, -6.4],
  [7.3, -5.9],
];

// While the first coastal download is in flight, the manifest already has
// the top of the cliff every two metres. Join it to the mainland without
// covering the house. Keep the two southern points from coastal_hinterland.py
// outside that survey, where the regional map alone would cut off the cape.
export function coastPreviewGeometry(grid) {
  if (grid?.step !== 2 || !grid.origin || grid.elevations?.length !== grid.width * grid.height) return null;
  const {
    origin: [west, sea],
    step,
    width,
    height,
    elevations,
  } = grid;
  const east = west + step * (width - 1),
    inland = sea + step * (height - 1);
  // Only the aligned grid can meet all three seams. A future survey with
  // different bounds should load normally until it has its own edge samples.
  if (west !== -130 || east !== 178 || sea !== -44 || inland !== 108) return null;
  const xs = [-644, -480, -402, -373, -346, -316, -288, -228, -196, -166, -152, -142, -136];
  const zs = [-96, -80, -62, -52, -48];
  for (let x = west; x <= east; x += step) {
    const nearCliff = (x >= -86 && x <= -36) || (x >= 76 && x <= 120);
    if (nearCliff || x % 4 === 0 || x === west || x === east) xs.push(x);
  }
  for (let z = sea; z <= inland; z += step) if ((z >= -18 && z <= 32) || !(z % 4)) zs.push(z);
  xs.push(196, 216, 240, 272, 312, 360, 428, 512, 644);
  zs.push(124, 144, 176, 196, 212, 240, 280, 340, 400, 480, 568, 644);
  // Both sides of the survey are sampled independently. Close the cut
  // from the lip down against the retained rock, including the rear edge.
  const south = xs.indexOf(-36),
    north = xs.indexOf(76),
    back = zs.indexOf(32),
    lip = zs.indexOf(-4);
  const rim = [];
  for (let j = lip; j <= back; j++) rim.push(j * xs.length + north);
  for (let i = north - 1; i > south; i--) rim.push(back * xs.length + i);
  for (let j = back; j >= lip; j--) rim.push(j * xs.length + south);
  const vertices = new Float32Array((xs.length * zs.length + rim.length * 2) * 3);
  const indices = [];
  for (let i = 0; i < xs.length; i++) {
    const x = xs[i];
    const seam = x <= -36 ? southSeam : northSeam;
    const distance = Math.min(Math.abs(x + 36), Math.abs(x - 76));
    const join = 1 - smooth(8, 21, distance);
    const point = Math.max(0, 49 - 0.037 * (x + 126) ** 2, 79 - 0.02 * (x + 346) ** 2);
    const shore = -Math.max(point, -coastLine(x));
    // Sample the broad mesa once per column and interpolate up its inland
    // slope. The fine survey carries both canyons and the beach profile.
    const near = hinterlandBaseHeight(x, -inland);
    const outer = x < west || x > east ? hinterlandBaseHeight(x, 0) : near;
    const hill = hinterlandBaseHeight(x, -200);
    const ridge = hinterlandBaseHeight(x, -400);
    for (let j = 0; j < zs.length; j++) {
      const z = zs[j],
        k = j * xs.length + i;
      let h,
        depth = z;
      if (x >= west && x <= east && z >= sea && z <= inland) {
        // At the north boundary the collision raster labels the retained
        // column as water. Use the first complete land column alongside it.
        const u = (x === 76 && z <= 32 ? x + step : x) - west;
        h = elevations[((z - sea) / step) * width + u / step];
        if (h < -7.29) h = FAR_SEA_LEVEL - 1;
        if (join && z >= -18 && z <= -4 && (x <= -36 || x >= 76)) {
          const [y, edge] = seam[(z + 18) / 2];
          const weather = Math.min(1, distance / 3);
          depth += (edge - z + weather * (0.47 * Math.sin(x * 0.79 + y * 0.24) + 0.25 * Math.sin(x * 1.7 - y * 0.48))) * join;
          h += (y - h + weather * 0.42 * Math.sin(x * 0.34 - edge * 0.21)) * join;
        }
        // Ease the inland edge into the mesa before the spacing widens.
        h += (near - h) * smooth(80, inland, z);
      } else {
        const level = outer + (near - outer) * smooth(0, inland, z) + (hill - near) * smooth(144, 240, z) + (ridge - hill) * smooth(260, 410, z);
        h = -9 + (level + 9) * smooth(shore - 3, shore + 4, z);
      }
      vertices[k * 3] = x;
      vertices[k * 3 + 1] = h;
      vertices[k * 3 + 2] = depth;
      if (!i || !j || (x > -36 && x <= 76 && z <= 32)) continue;
      const a = k - xs.length - 1;
      const diagonal = Math.max(h, vertices[a * 3 + 1]);
      if (Math.max(diagonal, vertices[(k - 1) * 3 + 1]) >= FAR_SEA_LEVEL) indices.push(a, k - 1, k);
      if (Math.max(diagonal, vertices[(a + 1) * 3 + 1]) >= FAR_SEA_LEVEL) indices.push(a, k, a + 1);
    }
  }
  // Duplicate the top edge to keep the cliff normal off the meadow.
  for (let i = 0; i < rim.length; i++) {
    const k = xs.length * zs.length + i * 2;
    const at = rim[i] * 3;
    const x = vertices[at],
      y = vertices[at + 1],
      z = vertices[at + 2];
    vertices.set([x, y, z, x + (x === 76 ? 0.04 : x === -36 ? -0.04 : 0), y - 2.5, z + (z === 32 ? 0.04 : 0)], 3 * k);
    if (i) indices.push(k - 2, k - 1, k, k, k - 1, k + 1);
  }
  const mesh = new THREE.BufferGeometry();
  mesh.setAttribute("position", new THREE.BufferAttribute(vertices, 3));
  mesh.setAttribute("color", new THREE.BufferAttribute(new Uint8Array(vertices.length).fill(255), 3, true));
  mesh.setIndex(indices);
  mesh.computeVertexNormals();
  return mesh;
}

// The survey assumed a positive minimum pitch. A low orbit can now pass
// its bounds. Sample only the exposed terrain there, never a glider or a
// canopy. The preview and the full land have separate lifetimes and caches.
export function coastFloorProbe(root) {
  const terrain = [],
    hits = [];
  const probe = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
  root.updateWorldMatrix(true, true);
  root.traverse((o) => {
    if (!o.isMesh) return;
    const land = /^hinterland_(ground|cliff|beach|talus)_/;
    if (o === root || land.test(o.name) || land.test(o.parent?.name)) terrain.push(o);
  });
  let lastX, lastZ, level;
  return (x, z) => {
    if (x === lastX && z === lastZ) return level;
    lastX = x;
    lastZ = z;
    level = FAR_SEA_LEVEL;
    probe.ray.origin.set(x, 200, z);
    for (const mesh of terrain) {
      // The preview opts out of pointer interaction. Only this vertical
      // probe should see its surface.
      THREE.Mesh.prototype.raycast.call(mesh, probe, hits);
    }
    for (const hit of hits) level = Math.max(level, hit.point.y);
    hits.length = 0;
    return level;
  };
}

// Original imagined settlement pattern, not a GIS inventory of real buildings or lighting.
// Sparse along the coastal terraces; the reserve's north bluff stays dark. Never put lamps at sea.
export function regionalLights(x, z, h) {
  if (h <= FAR_SEA_LEVEL || z < coastLine(x) + 38) return 0;
  const south = smooth(-900, -2200, x) * (1 - smooth(900, 3200, z));
  const inland = smooth(1000, 2600, z) * (1 - smooth(9000, 18000, z));
  return Math.max(south, inland) * smooth(0.3, 0.8, fbm(x / 450, z / 450, 2, 73)) * 0.7;
}

// The far map's texel centres in world space: x = S u |u| for u in (-1, 1).
export const farMapCoordinate = (i, size = FAR_MAP.size, extent = FAR_MAP.extent) => {
  const u = ((i + 0.5) / size) * 2 - 1;
  return extent * u * Math.abs(u);
};
// The far map as RGBA floats (height, scrub, lights, rock), row by row, yielding between batches of
// rows so the page stays responsive. `yieldTask` resolves when the next batch may run.
export async function buildFarMap({
  size = FAR_MAP.size,
  extent = FAR_MAP.extent,
  rowsPerTask = 20,
  yieldTask = null,
  shouldContinue = () => true,
} = {}) {
  const data = new Float32Array(size * size * 4),
    coordinates = Array.from({ length: size }, (_, i) => farMapCoordinate(i, size, extent));
  for (let row = 0; row < size; row++) {
    const z = coordinates[row];
    for (let column = 0; column < size; column++) {
      const x = coordinates[column],
        h = regionalHeight(x, z),
        cover = regionalCover(x, z, h),
        k = (row * size + column) * 4;
      data[k] = h;
      data[k + 1] = cover.scrub;
      data[k + 2] = regionalLights(x, z, h);
      data[k + 3] = cover.rock;
    }
    if (yieldTask && row % rowsPerTask === rowsPerTask - 1) {
      await yieldTask();
      if (!shouldContinue()) return null;
    }
  }
  return data;
}

// ── GLSL ────────────────────────────────────────────────────────────────────────────────────────
// The march and the shading, shared by the dome, the haze composite and the stars (which hide
// behind far hills). atmosphere.mjs includes it behind ATMO_FAR_FIELD and binds the uniforms.
const CAPTURE_TOP = 400;
export const farFieldGLSL = `
uniform sampler2D farMap, farNear, farCanopy;
uniform vec4 farNearBounds, farParams;
uniform float farSteps;
// The far map's warped coordinates: u = sign(x) sqrt(|x| / S).
vec2 farMapUv(vec2 xz) {
  vec2 u = sign(xz) * sqrt(min(abs(xz) / farParams.x, vec2(1.0)));
  return u * 0.5 + 0.5;
}
float farHash(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }
// At hundreds of metres only crown silhouettes survive. Broad pine/oak groves, with variable
// spacing and height, continue the authored near planting; no forest appears on a cliff or at sea.
float farTreeHeight(vec2 p, vec4 info) {
  if (info.r < 3.0 || info.a > .25 || info.g < .32) return 0.0;
  vec2 lower=vec2(farNearBounds.x,farNearBounds.y-1.0/farNearBounds.w);
  vec2 upper=vec2(farNearBounds.x+1.0/farNearBounds.z,farNearBounds.y);
  float transition=smoothstep(0.0,60.0,length(max(max(lower-p,p-upper),vec2(0.0))));
  vec2 cell=floor(p/36.0), f=fract(p/36.0);
  float seed=farHash(cell+61.7);
  if(seed<.62) return 0.0;
  vec2 centre=vec2(.25)+.5*vec2(farHash(cell+12.7),farHash(cell+46.1));
  float radius=mix(4.0,8.0,farHash(cell+5.3)), r=length((f-centre)*36.0)/radius;
  // Rounded, wind-flat crowns, not infinite vertical terrain columns.
  return transition*(5.0+7.0*seed)*sqrt(max(0.0,1.0-r*r));
}
float farRegionalSurface(vec2 p) {
  vec4 info=textureLod(farMap,farMapUv(p),0.0);
  return info.r + farTreeHeight(p,info);
}
vec2 farNearUv(vec2 xz) {
  return vec2((xz.x - farNearBounds.x) * farNearBounds.z, (farNearBounds.y - xz.y) * farNearBounds.w);
}
// Height of the ground (world y) under xz. Inside the capture
// a cell's alpha says whether anything was drawn there (filtered heights are divided by it, so the
// coast's edge keeps its height); an empty cell is the far map's land until the hinterland is in,
// and sea once it is (farParams.z: 0 no capture, 1 the mainland only, 2 the whole modelled land).
// A single return keeps the D3D11 compiler from reporting an unassigned height.
float farSurface(vec2 xz) {
  float result = 0.0;
  vec2 nuv = farNearUv(xz);
  if (farParams.z > 0.5 && all(greaterThan(nuv, vec2(0.0))) && all(lessThan(nuv, vec2(1.0)))) {
    vec4 near = textureLod(farNear, nuv, 0.0);
    float edge = min(min(nuv.x, 1.0 - nuv.x), min(nuv.y, 1.0 - nuv.y));
    float far = farParams.z < 1.5 || edge < 0.015 ? textureLod(farMap, farMapUv(xz), 0.0).r : 0.0;
    float ground = near.a > 0.5 ? near.r / near.a : farParams.z > 1.5 ? ${(FAR_SEA_LEVEL - 4).toFixed(2)} : far;
    // A heightfield cannot hold a crown over open ground, so planting only colours the land.
    result = edge < 0.015 ? mix(far, ground, smoothstep(0.0, 0.015, edge)) : ground;
  } else {
    result = farRegionalSurface(xz);
  }
  return result;
}
// Distance along d from eye to the first land the ray meets (or -1), before tMax. Earth's curvature
// (with the usual 13 % of it undone by refraction) lowers the land with distance. A ray that starts
// inside the land (an eye in the cave, the reflections' capture point) first walks out of it.
// The house and its cut cliff are raster geometry. The top-down land
// capture cannot represent openings beneath the surface. A primary camera
// already resolves the exact native solid within this retained X/Z strip.
vec2 farMainlandRasterInterval(vec3 eye, vec3 d, float rasterExit) {
  vec2 safeDirection = sign(d.xz + vec2(1e-9)) * max(abs(d.xz), vec2(1e-6));
  vec2 t0 = (vec2(-36.0, -24.0) - eye.xz) / safeDirection;
  vec2 t1 = (vec2(76.0, 32.0) - eye.xz) / safeDirection;
  vec2 near = min(t0, t1);
  vec2 far = max(t0, t1);
  return vec2(max(near.x, near.y), min(min(far.x, far.y), rasterExit));
}
float farMarch(vec3 eye, vec3 d, float tMax, float rasterExit) {
  if (farParams.y < 0.5 || d.y > farParams.w) return -1.0;
  vec2 nativeRaster = farMainlandRasterInterval(eye, d, rasterExit);
  float drop = 0.87 / (2.0 * 6371000.0);
  // Above both maps, a ray cannot meet land. Over the whole interval its
  // height is at least eye.y + t * rise, even with curvature. Allow five
  // metres above the capture for filtering and half-float rounding.
  float rise = d.y - drop * tMax;
  if (rise > 0.0) tMax = min(tMax, (${(CAPTURE_TOP + 5).toFixed(1)} - eye.y) / rise);
  float t = 2.0;
  int steps = int(farSteps);
  bool outside = eye.y > farSurface(eye.xz);
  float previous = t;
  for (int i = 0; i < steps; i++) {
    if (t > tMax) break;
    if (rasterExit > 2.0 && t >= nativeRaster.x && t < nativeRaster.y) {
      t = nativeRaster.y + 0.01;
      previous = t;
      outside = true;
      continue;
    }
    vec3 p = eye + d * t;
    float gap = p.y - drop * t * t - farSurface(p.xz);
    if (!outside) {
      if (gap > 0.5) outside = true;
      if (i > 40) return -1.0;
      previous = t;
      t += 3.0;
      continue;
    }
    if (gap < 0.0) {
      float a = previous, b = t;
      for (int k = 0; k < 6; k++) {
        float m = 0.5 * (a + b);
        vec3 q = eye + d * m;
        if (q.y - drop * m * m - farSurface(q.xz) < 0.0) b = m; else a = m;
      }
      return 0.5 * (a + b);
    }
    previous = t;
    // Big steps where the ray is high above the land, smaller near it (a slope bound of about 2), and
    // never under 3.5 % of the distance, so a ray grazing the mesa still reaches the hills behind it.
    t += max(0.6 + t * 0.035, min(gap * 0.5, 40.0 + t * 0.12));
  }
  return -1.0;
}
// Stars and environment captures still see the complete terrain proxy.
float farMarch(vec3 eye, vec3 d, float tMax) {
  return farMarch(eye, d, tMax, 0.0);
}
// The land's own light at a hit: albedo from the near capture's kind and planting or the far map's
// cover, lit by the sun, the moon and the sky as the scene's terrain is (Lambert).
vec3 farLandRadiance(vec3 eye, vec3 d, float t) {
  vec3 p = eye + d * t;
  float e = max(1.2, t * 0.0035);
  float hx = farSurface(p.xz + vec2(e, 0.0)) - farSurface(p.xz - vec2(e, 0.0));
  float hz = farSurface(p.xz + vec2(0.0, e)) - farSurface(p.xz - vec2(0.0, e));
  vec3 n = normalize(vec3(-hx, 2.0 * e, -hz));
  vec4 info = textureLod(farMap, farMapUv(p.xz), 0.0);
  float scrub = info.g, rock = info.a, sand = 0.0;
  vec2 nuv = farNearUv(p.xz);
  if (farParams.z > 0.5 && all(greaterThan(nuv, vec2(0.0))) && all(lessThan(nuv, vec2(1.0)))) {
    vec4 near = textureLod(farNear, nuv, 0.0);
    vec4 plant = textureLod(farCanopy, nuv, 0.0);
    float kind = near.a > 0.5 ? near.g / near.a : 0.0;
    sand = near.a > 0.5 && kind > 0.25 && kind < 0.75 ? 1.0 : 0.0;
    rock = near.a > 0.5 && kind > 0.75 ? 1.0 : 0.0;
    // Planting darkens the ground under it.
    scrub = clamp(plant.a, 0.0, 1.0) * 0.55;
  }
  // Chaparral and bare soil in patches a few metres across, faded out where a pixel spans them.
  vec2 cell = floor(p.xz / 7.0), f = fract(p.xz / 7.0);
  f = f * f * (3.0 - 2.0 * f);
  float speckle = mix(mix(farHash(cell), farHash(cell + vec2(1.0, 0.0)), f.x), mix(farHash(cell + vec2(0.0, 1.0)), farHash(cell + 1.0), f.x), f.y);
  scrub = clamp(scrub + (speckle - 0.5) * 0.7 * (1.0 - smoothstep(600.0, 2500.0, t)), 0.0, 1.0);
  float steep = 1.0 - smoothstep(0.55, 0.85, n.y);
  vec3 soil = vec3(0.40, 0.31, 0.21), chaparral = vec3(0.12, 0.14, 0.085), stone = vec3(0.56, 0.42, 0.29), beach = vec3(0.70, 0.60, 0.44);
  vec3 albedo = mix(soil, chaparral, scrub * (1.0 - steep));
  albedo = mix(albedo, stone, max(rock, steep * 0.8));
  albedo = mix(albedo, beach, sand);
  // Grove crowns and broad meadow patches break up the former uniform soil without new textures.
  float crown=farTreeHeight(p.xz,info);
  float outsideCapture=step(farNearBounds.x,p.x)*step(p.x,farNearBounds.x+1.0/farNearBounds.z)
    *step(farNearBounds.y-1.0/farNearBounds.w,p.z)*step(p.z,farNearBounds.y);
  if(outsideCapture<.5 && crown>1.) albedo=mix(albedo,vec3(.065,.10,.045),.8);
  float meadow=smoothstep(.4,.7,farHash(floor(p.xz/180.0)+91.));
  albedo=mix(albedo,vec3(.28,.29,.105),meadow*(1.-scrub)*(1.-max(rock,sand))*.24);
  vec3 light = atmoSunLight * max(dot(n, atmoSun), 0.0) + atmoMoonLight * max(dot(n, atmoMoon), 0.0)
    + ATMO_PI * atmoAmbient * (0.62 + 0.38 * n.y);
  vec3 radiance = albedo / ATMO_PI * light;
  // Warm coastal settlement lights: world-anchored points with a footprint filter. Their daylight
  // contribution is zero; the same far-field radiance appears in the sky, haze and sea reflection.
  float night=1.-smoothstep(-.12,.015,atmoSun.y);
  vec2 lampCell=floor(p.xz/58.),lampUV=fract(p.xz/58.);
  vec2 lampCentre=.2+.6*vec2(farHash(lampCell+4.1),farHash(lampCell+7.9));
  float footprint=max(.018,t*.000018), lamp=exp(-dot(lampUV-lampCentre,lampUV-lampCentre)/(footprint*footprint));
  radiance+=vec3(.95,.42,.12)*info.b*night*lamp*.35;
  // The air beyond the coast's own haze layer: extinction of about 0.06 per km near the ground,
  // in-scattering the horizon sky's colour.
  float air = exp(-t * 0.00006 * exp(-max(p.y, 0.0) / 1200.0));
  return radiance * air + (1.0 - air) * atmoSkyRadiance(vec3(d.x, max(d.y, 0.01), d.z));
}
`;

// The capture's shader: the top surface's height and kind (0 soil, 0.5 sand, 1 rock), or the
// planting's canopy height and cover.
const captureVertex = `
varying float vHeight;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vHeight = world.y;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;
const captureFragment = `
uniform float captureKind;
varying float vHeight;
void main() { gl_FragColor = vec4(vHeight, captureKind, 0.0, 1.0); }`;
// What moves or flies is left out (the gliders, the wind sock).
const AIRBORNE = /glider|windsock|sock|harness|sail|helmet/i;
const PLANT =
  /canopy|leaf|leaves|foliage|needle|frond|grass|flora|scrub|pine|palm|sage|shrub|agave|cactus|prickly|yucca|iceplant|daisy|oat|berry|bush|trunk|bark|branch/i;
const ROCK = /sandstone|bluff|stone|rock|badland/i;
const SAND = /beach sand|tideline|sand\b/i;

export function farFieldUniforms() {
  const placeholder = new THREE.DataTexture(new Float32Array([-100, 0, 0, 0]), 1, 1, THREE.RGBAFormat, THREE.FloatType);
  placeholder.needsUpdate = true;
  return {
    farMap: { value: placeholder },
    farNear: { value: placeholder },
    farCanopy: { value: placeholder },
    farNearBounds: {
      value: new THREE.Vector4(FAR_NEAR.minX, FAR_NEAR.maxZ, 1 / (FAR_NEAR.maxX - FAR_NEAR.minX), 1 / (FAR_NEAR.maxZ - FAR_NEAR.minZ)),
    },
    // extent, far map ready, near capture ready, the steepest ray that can meet land (d.y)
    farParams: { value: new THREE.Vector4(FAR_MAP.extent, 0, 0, 0.16) },
    farSteps: { value: 128 },
  };
}

// `uniforms` are atmosphere.mjs's (farFieldUniforms among them), shared with the dome, the haze
// composite and the stars.
export function createFarField(renderer, uniforms, { yieldTask = () => new Promise((resolve) => setTimeout(resolve, 0)) } = {}) {
  let disposed = false,
    farTexture = null,
    report = { far: "building", near: "waiting for the hinterland" };
  const started = performance.now();
  const ready = buildFarMap({ yieldTask, shouldContinue: () => !disposed }).then((data) => {
    if (!data || disposed) return;
    const halves = new Uint16Array(data.length);
    for (let i = 0; i < data.length; i++) halves[i] = THREE.DataUtils.toHalfFloat(data[i]);
    farTexture = new THREE.DataTexture(halves, FAR_MAP.size, FAR_MAP.size, THREE.RGBAFormat, THREE.HalfFloatType);
    farTexture.minFilter = farTexture.magFilter = THREE.LinearFilter;
    farTexture.wrapS = farTexture.wrapT = THREE.ClampToEdgeWrapping;
    farTexture.generateMipmaps = false;
    farTexture.needsUpdate = true;
    uniforms.farMap.value = farTexture;
    uniforms.farParams.value.y = 1;
    report.far = { ready: true, milliseconds: Math.round(performance.now() - started), size: FAR_MAP.size, extent: FAR_MAP.extent };
  });
  const targets = [0, 1].map(
    () =>
      new THREE.WebGLRenderTarget(FAR_NEAR.width, FAR_NEAR.height, {
        type: THREE.HalfFloatType,
        format: THREE.RGBAFormat,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        generateMipmaps: false,
        depthBuffer: true,
      })
  );
  const materials = [0, 0.5, 1].map(
    (kind) =>
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: { captureKind: { value: kind } },
        vertexShader: captureVertex,
        fragmentShader: captureFragment,
      })
  );
  const plantMaterial = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { captureKind: { value: 1 } },
    vertexShader: captureVertex,
    fragmentShader: captureFragment,
  });
  const top = CAPTURE_TOP,
    camera = new THREE.OrthographicCamera(
      -(FAR_NEAR.maxX - FAR_NEAR.minX) / 2,
      (FAR_NEAR.maxX - FAR_NEAR.minX) / 2,
      (FAR_NEAR.maxZ - FAR_NEAR.minZ) / 2,
      -(FAR_NEAR.maxZ - FAR_NEAR.minZ) / 2,
      1,
      top + 40
    );
  // Straight down with up = -Z: screen right is +x and screen up is -z, so v = (maxZ - z) / depth.
  camera.position.set((FAR_NEAR.minX + FAR_NEAR.maxX) / 2, top, (FAR_NEAR.minZ + FAR_NEAR.maxZ) / 2);
  camera.up.set(0, 0, -1);
  camera.lookAt(camera.position.x, 0, camera.position.z);
  camera.updateMatrixWorld(true);
  // Draw the land and its planting under `roots` from above (the mainland, the hinterland).
  // `complete` is true once the hinterland is among them: then an empty cell is sea.
  function captureNear(roots, complete = true) {
    if (disposed) return null;
    const ground = new THREE.Scene(),
      plants = new THREE.Scene();
    let meshes = 0;
    for (const root of roots.filter(Boolean)) {
      root.updateWorldMatrix(true, true);
      root.traverse((object) => {
        if (!object.isMesh || object.isSkinnedMesh || !object.geometry?.attributes?.position || object.userData.outline) return;
        const material = [object.material].flat()[0];
        if (!material || material.transparent || material.transmission > 0) return;
        const name = `${material.name || ""} ${object.name || ""}`;
        if (AIRBORNE.test(name) || object.userData.glider || object.parent?.userData?.glider) return;
        const kind = PLANT.test(name),
          proxy = object.isInstancedMesh
            ? new THREE.InstancedMesh(object.geometry, kind ? plantMaterial : materials[0], object.count)
            : new THREE.Mesh(object.geometry, kind ? plantMaterial : materials[ROCK.test(name) ? 2 : SAND.test(name) ? 1 : 0]);
        if (object.isInstancedMesh) proxy.instanceMatrix = object.instanceMatrix;
        proxy.matrixAutoUpdate = false;
        proxy.matrix.copy(object.matrixWorld);
        proxy.frustumCulled = false;
        (kind ? plants : ground).add(proxy);
        meshes++;
      });
    }
    if (!meshes) return null;
    const previousTarget = renderer.getRenderTarget(),
      previousClear = renderer.getClearColor(new THREE.Color()),
      previousAlpha = renderer.getClearAlpha(),
      previousAutoClear = renderer.autoClear,
      previousShadows = renderer.shadowMap.autoUpdate;
    try {
      renderer.shadowMap.autoUpdate = false;
      renderer.autoClear = true;
      // Cleared cells have alpha 0: nothing was drawn there.
      renderer.setClearColor(0x000000, 0);
      [ground, plants].forEach((scene, i) => {
        renderer.setRenderTarget(targets[i]);
        renderer.clear();
        renderer.render(scene, camera);
      });
    } finally {
      renderer.setRenderTarget(previousTarget);
      renderer.setClearColor(previousClear, previousAlpha);
      renderer.autoClear = previousAutoClear;
      renderer.shadowMap.autoUpdate = previousShadows;
    }
    uniforms.farNear.value = targets[0].texture;
    uniforms.farCanopy.value = targets[1].texture;
    uniforms.farParams.value.z = complete ? 2 : 1;
    report.near = {
      ready: true,
      complete,
      meshes,
      cells: [FAR_NEAR.width, FAR_NEAR.height],
      metres: +((FAR_NEAR.maxX - FAR_NEAR.minX) / FAR_NEAR.width).toFixed(2),
    };
    return report.near;
  }
  return {
    ready,
    captureNear,
    // The steepest ray that can still meet land, for the camera's height: rays above it skip the march.
    setEye(height) {
      uniforms.farParams.value.w = Math.min(0.6, Math.max(0.12, (250 - height) / 400));
    },
    evidence: () => ({
      method: "the modelled land drawn from above, and the hinterland's regional surface continued to 32 km, ray-marched inside the dome",
      ...report,
    }),
    dispose() {
      disposed = true;
      targets.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
      plantMaterial.dispose();
      farTexture?.dispose();
    },
  };
}
