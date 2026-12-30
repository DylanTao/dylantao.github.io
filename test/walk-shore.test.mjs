import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "../assets/js/three.module.min.js";
import { createWalkControls } from "../assets/js/home-scene/walk-controls.mjs";

class Element extends EventTarget {
  classList = { add() {}, remove() {}, toggle() {} };
  dataset = {};
  style = {};
  children = [];
  append(...nodes) {
    this.children.push(...nodes);
  }
  focus() {}
  remove() {}
  setAttribute() {}
  removeAttribute() {}
  setPointerCapture() {}
  getBoundingClientRect() {
    return { left: 0, top: 0, width: 100, height: 100 };
  }
  querySelector() {
    return null;
  }
}

// A fixed tide isolates the handoff between the native sand and the continuous
// seabed. The sand ends before the edge of the collision grid, as at x = -6.
for (const surface of [false, true])
  test("Walk's touch stick reaches dry sand " + (surface ? "after tapping Surface" : "directly from a dive"), async (t) => {
    const win = Object.assign(new EventTarget(), { matchMedia: () => ({ matches: true }), setTimeout() {}, clearTimeout() {} });
    const doc = Object.assign(new EventTarget(), { defaultView: win, createElement: () => new Element() });
    const element = () => Object.assign(new Element(), { ownerDocument: doc });
    const stage = element(),
      dive = element(),
      label = element();
    stage.querySelector = (selector) => (selector === "[data-world-dive]" ? dive : null);
    dive.querySelector = () => label;
    const floor = (z) => (z + 14) * 0.08;
    const waterAt = (x, z) => (floor(z) < 0 ? { id: "pacific", y: 0, floor: floor(z) } : null);
    const config = {
      rooms: [],
      walk: { region: { min: [-4, -3, -30], max: [4, 3, -8] }, start: { position: [0, floor(-16), -16], yaw: Math.PI, pitch: -0.35 } },
    };
    const sand = new THREE.BufferGeometry();
    const point = (x, z) => [x, floor(z), z];
    sand.setAttribute("position", new THREE.Float32BufferAttribute([point(-4, -23.5), point(4, -23.5), point(4, -8), point(-4, -8)].flat(), 3));
    sand.setIndex([0, 2, 1, 0, 3, 2]);
    const world = new THREE.Group().add(new THREE.Mesh(sand));
    let ready;
    const built = new Promise((resolve) => {
      ready = resolve;
    });
    const walk = createWalkControls({
      canvas: element(),
      stage,
      container: element(),
      camera: new THREE.PerspectiveCamera(45, 390 / 844),
      world,
      waterAt,
      getConfig: () => config,
      view: () => ({ room: "outside" }),
      isReduced: () => true,
      isFullscreen: () => true,
      requestFrame: ready,
      gamepads: { poll: () => ({ move: [0, 0], look: [0, 0] }) },
    });
    t.after(() => walk.dispose());
    walk.prepare();
    await built;
    assert.ok(walk.enter());
    const move = stage.children.flatMap((group) => group.children).find((pad) => pad.dataset.worldStick === "move");
    const press = (type, y) =>
      move.dispatchEvent(Object.assign(new Event("pointer" + type), { pointerId: 1, clientX: 50, clientY: y, pointerType: "touch" }));
    const step = (seconds) => {
      for (let i = 0; i < seconds * 30; i++) walk.frame(1 / 30);
    };
    step(1);
    press("down", 10);
    step(5);
    press("up", 10);
    assert.equal(dive.hidden, false);
    dive.dispatchEvent(new Event("click"));
    step(2);
    assert.ok(walk.pose().eye < -0.3);
    assert.equal(label.textContent, "Surface");
    if (surface) {
      dive.dispatchEvent(new Event("click"));
      step(3);
      assert.equal(walk.pose().diving, false);
      assert.ok(walk.pose().eye > 0);
    }
    press("down", 90);
    for (let i = 0; i < 360 && walk.pose().wet; i++) walk.frame(1 / 30);
    press("up", 90);
    step(1);
    assert.equal(walk.pose().diving, false);
    assert.equal(walk.pose().wet, false);
    assert.equal(walk.pose().grounded, true);
    assert.equal(dive.hidden, true);
  });
