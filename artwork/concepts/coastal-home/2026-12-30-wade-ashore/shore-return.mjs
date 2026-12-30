// Run from the site root. No renderer, device, or live waves.
// Decode the coast GLB. Cast a narrow 0.5 m grid along the x=-6 m return,
// then use the site's bed extension and a fixed sea level to isolate footing.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
const root = pathToFileURL((process.env.SITE_ROOT || process.cwd()) + "/");
const load = (url) => import(new URL(url, root));
const THREE = await load("assets/js/three.module.min.js");
const { createWalkControls } = await load("assets/js/home-scene/walk-controls.mjs");
const { nativeHouseGeometry } = await load("test/helpers/coastal-native-geometry.mjs");
const { fillSeabed, SEA_LEVEL } = await load("assets/js/home-scene/sea-optics.mjs");
const { continuousDiveBed, insideDiveArea, DIVE } = await load("assets/js/home-scene/pacific-diving.mjs");
const config = JSON.parse(readFileSync(new URL("assets/models/home/manifest.json", root)));
// Use only the shore. Each trial starts standing in the same shallows.
delete config.walk.places.entrance;
config.walk.start = { position: [-6, -7.52, -16], yaw: Math.PI, pitch: -0.35 };
const coast = await nativeHouseGeometry(config.coast, config);
const world = new THREE.Group();
world.add(coast);
const x = -6,
  x0 = -9,
  z0 = -10,
  width = 12,
  rows = 75,
  cell = 0.5;
const heights = new Float32Array(width * rows),
  hit = new Uint8Array(width * rows);
const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0), 0, 22);
for (let j = 0; j < rows; j++)
  for (let i = 0; i < width; i++) {
    ray.ray.origin.set(x0 + cell * (i + 0.5), SEA_LEVEL + 0.7, z0 - cell * (j + 0.5));
    const first = ray.intersectObject(coast, true)[0];
    if (first) {
      hit[j * width + i] = 1;
      heights[j * width + i] = first.point.y;
    }
  }
const { level } = fillSeabed({ width, rows, cell, heights, hit });
function sample(x, z) {
  const i = Math.floor((x - x0) / cell),
    j = Math.floor((z0 - z) / cell);
  return i < 0 || i >= width || j < 0 || j >= rows ? null : { height: level[j * width + i], rock: 0, reach: 0 };
}
const waterAt = (x, z) => {
  const floor = sample(x, z);
  if (!floor || floor.height >= SEA_LEVEL - 0.001) return null;
  const d = insideDiveArea(x, z, DIVE.opticalMargin) && continuousDiveBed(sample, x, z);
  return { id: "pacific", y: SEA_LEVEL, ...(d ? { floor: d.height } : {}) };
};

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
let fps = 30;
let tick = 0,
  log = [];
const step = (seconds) => {
  for (let j = 0; j < seconds * fps; j++) {
    controls.frame(1 / fps);
    tick++;

    const e = controls.pose();
    log.push({
      time: tick / fps,
      z: +e.position[2].toFixed(2),
      foot: +e.position[1].toFixed(2),
      eye: +e.eye.toFixed(3),
      wet: e.wet,
      ground: e.grounded,
      button: dive.hidden ? "-" : label.textContent,
      status: e.waterStatus,
    });
  }
};
const results = [];
for (fps of [10, 15, 30, 60, 120])
  for (reduced of [true, false])
    for (const manual of [false, true]) {
      if (!controls.labPlace({ position: [x, null, -16], yaw: Math.PI, pitch: -0.35 })) throw Error("missing shore");
      tick = 0;
      log = [];
      step(1);
      pointer(move, "down", 1, 10);
      step(5);
      pointer(move, "up", 1, 10);
      if (dive.hidden) throw Error("no dive at " + fps);
      dive.dispatchEvent(new Event("click"));
      step(2);
      const submerged = log.at(-1).eye < SEA_LEVEL;
      if (manual) {
        dive.dispatchEvent(new Event("click"));
        step(3);
      }
      pointer(move, "down", 2, 90);
      const start = tick;
      for (let steps = 0; steps < fps * 17 && log.at(-1).wet; steps++) step(1 / fps);
      pointer(move, "up", 2, 90);
      const out = log.at(-1);
      const release = log.slice(start).find((r) => r.status !== "Diving · Pacific");
      const firstGround = log.slice(start).find((r) => !r.wet && r.ground);
      step(1);
      const end = log.at(-1);
      results.push({
        fps,
        reduced,
        manual,
        submerged,
        firstClear: release?.z ?? null,
        cleared: release ? +(release.eye - SEA_LEVEL).toFixed(3) : null,
        firstDry: firstGround?.z ?? null,
        finalZ: end.z,
        delay: +(out.time - start / fps).toFixed(3),
        status: end.status,
        ground: end.ground,
        wet: end.wet,
      });
    }
controls.dispose();
console.log(JSON.stringify(results, null, 2));
