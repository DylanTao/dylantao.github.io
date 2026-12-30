import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "../assets/js/three.module.min.js";
import { createWalkControls } from "../assets/js/home-scene/walk-controls.mjs";

class Element extends EventTarget {
  classList = { add() {}, remove() {}, toggle() {} };
  dataset = {};
  style = {};
  focus() {}
  append() {}
  remove() {}
  setAttribute() {}
  setPointerCapture() {}
  querySelector() {
    return null;
  }
}

// No WebGL or streamed geometry. Only the real lens, input handlers and one settled frame.
function setup(t, w = 390, h = 844) {
  const win = Object.assign(new EventTarget(), { matchMedia: () => ({ matches: true }), clearTimeout() {}, setTimeout() {} });
  const doc = Object.assign(new EventTarget(), { defaultView: win, createElement: () => new Element() });
  const el = () => Object.assign(new Element(), { ownerDocument: doc });
  const stage = el(),
    canvas = el(),
    container = el();
  Object.assign(win, { innerWidth: w, innerHeight: h });
  canvas.getBoundingClientRect = () => ({ width: win.innerWidth, height: win.innerHeight });
  const camera = new THREE.PerspectiveCamera(45, w / h);
  const config = { walk: { start: { position: [0, 0, 0] } }, rooms: [] };
  const controls = createWalkControls({
    canvas,
    stage,
    container,
    camera,
    world: { children: [] },
    isReduced: () => true,
    isFullscreen: () => true,
    getConfig: () => config,
    view: () => ({ room: "outside" }),
    gamepads: { poll: () => ({ move: [0, 0], look: [0, 0] }) },
  });
  t.after(() => controls.dispose());
  assert.ok(controls.enter());
  const frame = () => controls.frame(1 / 60);
  const pointer = (type, id, x, y, pointerType = "touch") =>
    canvas.dispatchEvent(Object.assign(new Event("pointer" + type), { pointerType, pointerId: id, clientX: x, clientY: y, button: 0 }));
  const wheel = (deltaY) => canvas.dispatchEvent(Object.assign(new Event("wheel"), { deltaY, deltaMode: 0 }));
  const key = (key) => canvas.dispatchEvent(Object.assign(new Event("keydown"), { key }));
  frame();
  const resize = (width, height) => {
    win.innerWidth = width;
    win.innerHeight = height;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    win.dispatchEvent(new Event("resize"));
  };
  return { controls, camera, frame, pointer, wheel, key, resize, doc, canvas };
}
function mouseLock(t, { raw = true } = {}) {
  const { controls, canvas, doc, pointer } = setup(t, 1200, 700);
  const calls = [];
  const pending = Promise.withResolvers();
  const grant = () => {
    doc.pointerLockElement = canvas;
    doc.dispatchEvent(new Event("pointerlockchange"));
  };
  canvas.requestPointerLock = (options) => {
    calls.push(options?.unadjustedMovement ? "raw" : "plain");
    if (!raw && options) throw new TypeError("Unsupported option");
    if (!options && raw) return grant();
    return pending.promise.then(grant);
  };
  doc.exitPointerLock = () => {
    doc.pointerLockElement = null;
    doc.dispatchEvent(new Event("pointerlockchange"));
  };
  pointer("down", 1, 420, 240, "mouse");
  pointer("up", 1, 420, 240, "mouse");
  assert.deepEqual(calls, raw ? ["raw"] : ["raw", "plain"]);
  return { controls, calls, pending, doc, canvas };
}

const settle = () => new Promise((resolve) => setImmediate(resolve));

test("a walking visitor can still use ordinary mouse capture when raw motion is unsupported", async (t) => {
  const { calls, pending, doc, canvas } = mouseLock(t);
  pending.reject(new DOMException("Unsupported movement", "NotSupportedError"));
  await settle();
  assert.deepEqual(calls, ["raw", "plain"]);
  assert.equal(doc.pointerLockElement, canvas);
});

for (const [mode, interrupt] of [
  ["leaving Walk", (c) => c.exit()],
  ["opening a dialog", (c) => c.suspendInput(true)],
  [
    "closing a dialog again",
    (c) => {
      c.suspendInput(true);
      c.suspendInput(false);
    },
  ],
  [
    "returning to Walk",
    (c) => {
      c.exit();
      assert.ok(c.enter());
    },
  ],
  ["disposing the scene", (c) => c.dispose()],
]) {
  test(mode + " cancels a pending mouse capture fallback", async (t) => {
    const { controls, calls, pending } = mouseLock(t);
    interrupt(controls);
    pending.reject(new DOMException("Unsupported movement", "NotSupportedError"));
    await settle();
    assert.deepEqual(calls, ["raw"]);
  });

  for (const raw of [true, false])
    test(mode + " releases a late " + (raw ? "raw" : "ordinary") + " mouse capture", async (t) => {
      const { controls, doc, canvas, pending } = mouseLock(t, { raw });
      interrupt(controls);
      pending.resolve();
      await settle();
      assert.notEqual(doc.pointerLockElement, canvas);
    });
}

test("outward pinch moves the portrait lens on the first small stroke", (t) => {
  const { camera, frame, pointer } = setup(t);
  const old = camera.fov;
  const scale = camera.projectionMatrix.elements[5];
  pointer("down", 1, 100, 240);
  pointer("down", 2, 200, 240);
  pointer("move", 2, 220, 240);
  frame();
  assert.ok(camera.projectionMatrix.elements[5] > scale);
  assert.ok(camera.fov < old);
});
for (const action of ["wheel", "keyboard"]) {
  test(action + " also zooms from the displayed portrait lens", (t) => {
    const { camera, key, wheel, frame } = setup(t);
    const old = camera.fov;
    if (action === "wheel") wheel(-100);
    else key("+");
    frame();
    assert.ok(camera.fov < old);
    key("Home");
    frame();
    assert.equal(camera.fov, old);
  });
}
test("widening at the portrait limit leaves the original landscape framing alone", (t) => {
  const { camera, controls, key, frame } = setup(t);
  const initial = controls.evidence().fov;
  key("-");
  frame();
  assert.equal(camera.fov, 90);
  camera.aspect = 844 / 390;
  camera.updateProjectionMatrix();
  frame();
  assert.equal(camera.fov, initial);
});
test("a fresh inward step after widening is visible without any wasted travel", (t) => {
  const { camera, frame, wheel } = setup(t);
  wheel(-500);
  frame();
  wheel(800);
  frame();
  assert.ok(Math.abs(camera.fov - 90) < 1e-9);
  wheel(-10);
  frame();
  assert.ok(camera.fov < 90);
});
test("landscape zoom and interrupted pinches keep their familiar behaviour", (t) => {
  const { camera, controls, frame, pointer } = setup(t, 844, 390);
  const initial = camera.fov;
  const { yaw, pitch } = controls.pose();
  pointer("down", 1, 100, 240);
  pointer("down", 2, 200, 240);
  pointer("move", 2, 220, 240);
  frame();
  assert.ok(Math.abs(camera.fov - initial / 1.2) < 1e-9);
  const zoomed = camera.fov;
  pointer("cancel", 2, 220, 240);
  pointer("move", 1, 300, 320);
  frame();
  assert.equal(camera.fov, zoomed);
  assert.equal(controls.pose().yaw, yaw);
  assert.equal(controls.pose().pitch, pitch);
});

test("rotating while a finger is down retires its old coordinates without trapping the next look", (t) => {
  const { controls, frame, pointer, resize } = setup(t);
  const { yaw, pitch } = controls.pose();
  pointer("down", 1, 280, 610);
  resize(844, 390);
  pointer("move", 1, 610, 110);
  frame();
  assert.equal(controls.pose().yaw, yaw);
  assert.equal(controls.pose().pitch, pitch);
  pointer("up", 1, 610, 110);
  pointer("down", 2, 610, 110);
  pointer("move", 2, 615, 110);
  frame();
  assert.ok(controls.pose().yaw > yaw);
});
test("rotating with a pinch in flight cannot zoom on a stale touch", (t) => {
  const { camera, frame, pointer, resize } = setup(t);
  pointer("down", 1, 100, 400);
  pointer("down", 2, 210, 400);
  resize(844, 390);
  frame();
  const old = camera.fov;
  pointer("move", 2, 400, 180);
  frame();
  assert.equal(camera.fov, old);
});
test("minor browser bar height changes leave an ongoing turn alone", (t) => {
  const { controls, frame, pointer, resize } = setup(t);
  const { yaw } = controls.pose();
  pointer("down", 1, 180, 400);
  resize(390, 800);
  pointer("move", 1, 200, 400);
  frame();
  assert.ok(controls.pose().yaw > yaw);
});

for (const kind of ["mouse", "touch"]) {
  test(kind + " finishes a drag even when only the release reports the last movement", (t) => {
    function run(lastMove) {
      const { canvas, controls, frame, pointer } = setup(t, 844, 390);
      let grabs = 0;
      canvas.requestPointerLock = () => grabs++;
      pointer("down", 1, 120, 140, kind);
      pointer("move", 1, 123, 140, kind);
      if (lastMove) pointer("move", 1, 230, 165, kind);
      pointer("up", 1, 230, 165, kind);
      frame();
      const { yaw, pitch } = controls.pose();
      return { yaw, pitch, grabs };
    }
    const delivered = run(true);
    assert.equal(delivered.grabs, 0);
    assert.deepEqual(run(false), delivered);
  });
}

test("a tap, cancellation and lost capture never apply a final turn", (t) => {
  for (const end of ["up", "cancel", "lost"]) {
    const { canvas, controls, frame, pointer } = setup(t, 844, 390);
    const { yaw, pitch } = controls.pose();
    let grabs = 0;
    canvas.requestPointerLock = () => grabs++;
    pointer("down", 1, 120, 140, "mouse");
    if (end === "lost") canvas.dispatchEvent(Object.assign(new Event("lostpointercapture"), { pointerId: 1, clientX: 0, clientY: 0 }));
    else pointer(end, 1, end === "up" ? 125 : 0, 140, "mouse");
    frame();
    assert.equal(grabs, Number(end === "up"));
    assert.equal(controls.pose().yaw, yaw);
    assert.equal(controls.pose().pitch, pitch);
  }
});
