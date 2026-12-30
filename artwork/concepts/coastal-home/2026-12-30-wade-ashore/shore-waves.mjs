// Run from the site root. --quick selects twelve runs. --drop-column simulates a one-frame failure separately.
const inject = process.argv.includes("--drop-column");
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
const root = pathToFileURL((process.env.SITE_ROOT || process.cwd()) + "/");
// Extract just the CPU path from the local production source, without importing the rendering stack.
const text = readFileSync(new URL("assets/js/home-scene/environment.mjs", root), "utf8");
function section(from, until) {
  const a = text.indexOf(from),
    b = text.indexOf(until, a);
  if (a < 0 || b < 0) throw Error("Check environment.mjs at " + from);
  return text.slice(a, b);
}
const js = [
  'export function ocean({THREE,config,bathymetry,coastWind,sampleOcean,oceanWindState,createOceanHeightSampler,OCEAN_WAVES,createCoastalSurf,COASTAL_SURF,insideCoastalTidePool,shoreGridZ,createRenderedWaterSampler,SEA_LEVEL,SEA_PLANE,insideDiveArea,continuousDiveBed,DIVE},{compact=true,style="realistic"}={}){',
  "const beach=config.beach,pools=config.terrain.tidePools??[],surfaceEnabled=true,time={value:0},modelWater=new THREE.MeshBasicMaterial();let sharedWater;",
  section("  const diveBedAt =", "  let underwater"),
  section("  const swellHeight =", "  const surfMaterials ="),
  section("  const waterGeometry =", "  ocean.receiveShadow ="),
  section("  function renderedSpectrum", "  function classifyWaterAt"),
  "return {waterAt,surf,reset(seconds,minute){coastWind.update({seconds,minute});time.value=seconds;currentSea();surf.rebuild(seconds);},advance(seconds){time.value=seconds;coastWind.update({seconds});currentSea();surf.advance(seconds);}};}",
];

const { ocean } = await import("data:text/javascript;base64," + Buffer.from(js.join("\n")).toString("base64"));
// A CPU raster at the same half-metre cell centres as the production depth pass.
// Equivalent clipping rules to bathymetry.mjs. No GPU or assumption of pixel parity.
export function terrain({ THREE, fillSeabed, SEA_LEVEL: sea, SEABED_BOUNDS: bounds }, roots) {
  const cell = 0.5,
    clip = sea + 0.5;
  const width = Math.round((bounds.maxX - bounds.minX) / cell),
    rows = Math.round((bounds.maxZ - bounds.minZ) / cell);
  const hit = new Uint8Array(width * rows),
    heights = new Float32Array(width * rows).fill(-Infinity),
    rock = new Uint8Array(width * rows);
  for (const root of roots) {
    root.updateWorldMatrix(true, true);
    root.traverse((mesh) => {
      if (!mesh.isMesh || mesh.isSkinnedMesh || mesh.isInstancedMesh || mesh.userData.outline || !mesh.geometry?.attributes.position) return;
      const material = [mesh.material].flat()[0];
      if (!material || material.transparent || material.transmission > 0) return;
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      const box = mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
      if (
        box.min.y > clip ||
        box.max.y < sea - 40 ||
        box.max.x < bounds.minX ||
        box.min.x > bounds.maxX ||
        box.min.z > bounds.maxZ ||
        box.max.z < bounds.minZ
      )
        return;
      const isRock = /beach sand|tideline sand/i.test(material.name || "") ? 0 : 1;
      const p = mesh.geometry.attributes.position,
        idx = mesh.geometry.index;
      const points = Array.from({ length: p.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld));
      const pos = (i) => points[idx ? idx.getX(i) : i],
        flip = mesh.matrixWorld.determinant() < 0;
      for (let n = 0; n < (idx?.count ?? p.count); n += 3) {
        const a = pos(n),
          b = pos(n + 1),
          c = pos(n + 2);
        const ux = b.x - a.x,
          uz = b.z - a.z,
          vx = c.x - a.x,
          vz = c.z - a.z,
          det = ux * vz - uz * vx;
        if (Math.abs(det) < 1e-12) continue;
        const front = det < 0 !== flip,
          top = front ? clip : sea;
        if (Math.min(a.y, b.y, c.y) > top) continue;
        const loX = Math.max(0, Math.ceil((Math.min(a.x, b.x, c.x) - bounds.minX) / cell - 0.5)),
          hiX = Math.min(width - 1, Math.floor((Math.max(a.x, b.x, c.x) - bounds.minX) / cell - 0.5)),
          loZ = Math.max(0, Math.ceil((bounds.maxZ - Math.max(a.z, b.z, c.z)) / cell - 0.5)),
          hiZ = Math.min(rows - 1, Math.floor((bounds.maxZ - Math.min(a.z, b.z, c.z)) / cell - 0.5));
        for (let j = loZ; j <= hiZ; j++)
          for (let i = loX; i <= hiX; i++) {
            const k = j * width + i,
              dx = bounds.minX + (i + 0.5) * cell - a.x,
              dz = bounds.maxZ - (j + 0.5) * cell - a.z;
            const u = (dx * vz - dz * vx) / det,
              v = (ux * dz - uz * dx) / det;
            if (u < 0 || v < 0 || u + v > 1) continue;
            const y = a.y + u * (b.y - a.y) + v * (c.y - a.y);
            if (y > top || (front && heights[k] >= y)) continue;
            hit[k] = 1;
            heights[k] = front ? y : clip;
            rock[k] = front ? isRock : 0;
          }
      }
    });
  }
  const { level, reach, shore, captured } = fillSeabed({ width, rows, cell, heights, hit });
  const half = (n) => THREE.DataUtils.fromHalfFloat(THREE.DataUtils.toHalfFloat(n));
  for (let i = 0; i < level.length; i++) {
    level[i] = half(level[i]);
    reach[i] = half(Math.min(reach[i], 1e4));
    shore[i] = half(Math.min(shore[i], 1e4));
  }
  return {
    captured,
    sample(x, z) {
      const i = Math.max(0, Math.min(width - 1, Math.floor((x - bounds.minX) / cell))),
        j = Math.max(0, Math.min(rows - 1, Math.floor((bounds.maxZ - z) / cell))),
        k = j * width + i;
      return { height: level[k], rock: rock[k], reach: reach[k], shore: shore[k] };
    },
  };
}

const load = (url) => import(new URL(url, root));
const scene = (mod) => load("assets/js/home-scene/" + mod + ".mjs");
const THREE = await load("assets/js/three.module.min.js");
const { createWalkControls } = await scene("walk-controls");
const { nativeHouseGeometry } = await load("test/helpers/coastal-native-geometry.mjs");
const config = JSON.parse(readFileSync(new URL("assets/models/home/manifest.json", root)));
const coast = await nativeHouseGeometry(config.coast, config);
const roots = [coast];
if (config.hinterland?.file) roots.push(await nativeHouseGeometry(config.hinterland.file, config));
const world = new THREE.Group().add(...roots);
const api = { THREE, config };
for (const mod of [
  "sea-optics",
  "bathymetry",
  "pacific-diving",
  "coastal-surf",
  "coastal-surf-material",
  "ocean-spectrum",
  "rain-water-sampler",
  "wind-field",
])
  Object.assign(api, await scene(mod));
const { SEA_LEVEL, diveWater } = api;
const bathymetry = terrain(api, roots);
const { reset, advance, waterAt: productionWater } = ocean({ ...api, bathymetry }, { compact: true });

let dropColumn = false;
const waterAt = (x, z) => (dropColumn ? null : productionWater(x, z));
delete config.walk.places.entrance;
config.walk.start = { position: [-6, -7.52, -16], yaw: Math.PI, pitch: -0.35 };
const startX = -6;

class Element extends EventTarget {
  classList = { add() {}, remove() {}, toggle() {} };
  dataset = {};
  style = {};
  children = [];
  focus() {}
  append(...children) {
    this.children.push(...children);
  }
  remove() {}
  setAttribute() {}
  removeAttribute() {}
  setPointerCapture() {}
  querySelector() {
    return null;
  }
  getBoundingClientRect() {
    return { left: 0, top: 0, width: 100, height: 100 };
  }
}
const win = Object.assign(new EventTarget(), {
  matchMedia: () => ({ matches: true }),
  clearTimeout() {},
  setTimeout() {},
  innerWidth: 390,
  innerHeight: 844,
});
const doc = Object.assign(new EventTarget(), { defaultView: win, createElement: () => new Element() });
const el = () => Object.assign(new Element(), { ownerDocument: doc });
const stage = el(),
  canvas = el(),
  container = el(),
  jump = el(),
  dive = el(),
  label = el();
stage.querySelector = (s) => (s === "[data-world-dive]" ? dive : s === "[data-world-jump]" ? jump : null);
dive.querySelector = () => label;
const camera = new THREE.PerspectiveCamera(45, 390 / 844);
let reduced = true;
const controls = createWalkControls({
  canvas,
  stage,
  container,
  camera,
  world,
  isReduced: () => reduced,
  isFullscreen: () => true,
  getConfig: () => config,
  view: () => ({ room: "outside" }),
  waterAt,
  gamepads: { poll: () => ({ move: [0, 0], look: [0, 0] }) },
});
controls.prepare();
for (let n = 0; n < 100 && !controls.evidence().ready; n++) await new Promise((r) => setTimeout(r, 10));
if (!controls.evidence().ready || !controls.enter()) throw Error("missing field");
const [move] = stage.children[0].children;
const pointer = (pad, type, id, y) =>
  pad.dispatchEvent(Object.assign(new Event("pointer" + type), { pointerId: id, clientY: y, clientX: 50, pointerType: "touch" }));
const rows = [];
function trial(phase, minute, manual, hz, still) {
  reduced = still;
  reset(phase, minute);
  if (!controls.labPlace({ position: [startX, null, -16], yaw: Math.PI, pitch: -0.35 })) throw Error("missing shore");
  let step = 0,
    firstLoss = null,
    firstEnd = null,
    bad = 0,
    reWets = 0,
    highestJump = 0,
    crosses = 0,
    eyeClear = null,
    maxDepth = -Infinity,
    lowWater = false;
  const trace = [];
  const initial = controls.evidence().blockedFrames;
  let injectedAt = null,
    eyeAtDrop = null;
  const advanceFrame = (leg) => {
    const prior = controls.pose();
    dropColumn = false;
    if (inject && leg === "back" && prior.diving && injectedAt === null) {
      const actual = productionWater(prior.position[0], prior.position[2]);
      if (diveWater(actual) && actual.y - actual.floor < 0.32 && prior.eye >= actual.y) {
        dropColumn = true;
        injectedAt = prior.position[2];
        eyeAtDrop = prior.eye - actual.y;
      }
    }
    controls.frame(1 / hz);
    step++;
    const e = controls.pose(),
      column = waterAt(e.position[0], e.position[2]);
    const record = {
      step,
      sec: +(step / hz).toFixed(3),
      leg,
      z: +e.position[2].toFixed(4),
      y: column?.y,
      bed: column?.floor,
      foot: e.position[1],
      wet: e.wet,
      ground: e.grounded,
      eye: e.eye,
      dive: e.diving,
      status: e.waterStatus,
      button: dive.hidden ? "-" : label.textContent,
    };
    trace.push(record);
    if (leg !== "in" && e.diving && column) maxDepth = Math.max(maxDepth, column.y - e.eye);
    if (prior.diving && !e.diving) {
      firstEnd ??= record;
      eyeClear = column ? e.eye - column.y : null;
    }
    if (prior.diving && !diveWater(column)) lowWater = true;
    if (leg === "back" || leg === "dry") {
      if (!column) firstLoss ??= record;
      if (!prior.wet && e.wet) reWets++;
      if (prior.wet !== e.wet) crosses++;
      if (e.diving && (!column || !e.wet)) bad++;
      highestJump = Math.max(highestJump, Math.abs(prior.eye - e.eye));
    }
    if (!still) advance(phase + step / hz);
  };
  for (let i = 0; i < hz; i++) advanceFrame("settle");
  pointer(move, "down", 1, 10);
  for (let i = 0; i < hz * 8 && (i < 5 * hz || dive.hidden); i++) advanceFrame("in");
  pointer(move, "up", 1, 10);
  if (dive.hidden) throw Error("No dive in 8 seconds at phase " + phase);
  dive.dispatchEvent(new Event("click"));
  for (let i = 0; i < hz * 2; i++) advanceFrame("down");
  if (manual) {
    dive.dispatchEvent(new Event("click"));
    for (let i = 0; i < hz * 3; i++) advanceFrame("up");
  }
  pointer(move, "down", 2, 90);
  const start = step;
  for (let i = 0; i < hz * 17 && controls.pose().position[2] < -11.9; i++) advanceFrame("back");
  pointer(move, "up", 2, 90);
  const back = (step - start) / hz;
  for (let i = 0; i < hz * 2; i++) advanceFrame("dry");
  const e = controls.pose(),
    blocked = controls.evidence().blockedFrames - initial;
  const row = {
    phase,
    minute,
    manual,
    hz,
    still,
    pass: e.position[2] >= -12 && !e.diving && !e.wet && e.grounded && maxDepth > 0.08,
    z: +e.position[2].toFixed(2),
    status: e.waterStatus,
    blocked,
    bad,
    lowWater,
    ...(inject ? { injectedAt, eyeAtDrop } : {}),
    firstEnd: firstEnd?.z,
    eyeClear,
    firstLoss: firstLoss?.z,
    back,
    highestJump,
    maxDepth,
    reWets,
    crosses,
  };
  rows.push(row);
}
// A deliberate one-frame missing column when the swimmer reaches the sand.
// The live-wave runs are kept separate and do not use this fallback.
if (inject) {
  for (const phase of [0, 2, 5]) for (const hz of [10, 30, 60]) trial(phase, 780, false, hz, false);
} else {
  // Three 13:00 phase samples and two wind extremes.
  // The still cases freeze the wave clock, as reduced motion does on the site.
  for (const phase of [0, 2, 5]) for (const still of [false, true]) for (const manual of [false, true]) trial(phase, 780, manual, 30, still);
  if (!process.argv.includes("--quick")) {
    for (const minute of [540, 900])
      for (const phase of [0, 1.5, 3.5, 7, 11.5, 18])
        for (const hz of [10, 60]) for (const still of [false, true]) for (const manual of [false, true]) trial(phase, minute, manual, hz, still);
  }
}

controls.dispose();
console.log(JSON.stringify(rows, null, 2));
if (inject) {
  if (rows.some((r) => !r.pass || r.bad || !r.lowWater || r.firstEnd !== r.firstLoss)) process.exitCode = 1;
} else if (rows.some((r) => !r.pass || r.bad || r.firstLoss == null || r.firstEnd == null || r.firstEnd >= r.firstLoss)) process.exitCode = 1;
