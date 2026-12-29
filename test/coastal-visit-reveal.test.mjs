import test from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera } from "../assets/js/three.module.min.js";
import { createSceneDissolve } from "../assets/js/home-scene/scene-dissolve.mjs";

// Hold the browser's animation clock independently of actual WebGL draws,
// exactly as the first Film or Boat request holds the entrance frame.
function rig(t, reduced = false) {
  const saved = ["requestAnimationFrame", "document", "performance"].map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]);
  let now = 1000;
  Object.defineProperty(globalThis, "performance", { configurable: true, value: { now: () => now } });
  const callbacks = [],
    changes = [];
  let overlays = 0,
    draws = 0;
  const camera = new PerspectiveCamera();
  globalThis.requestAnimationFrame = (fn) => callbacks.push(fn);
  globalThis.document = {
    createElement: () => {
      overlays++;
      return { style: {}, setAttribute() {}, getContext: () => null, remove() {} };
    },
  };
  const scene = createSceneDissolve({
    canvas: { clientHeight: 800, after() {} },
    isReduced: () => reduced,
    frameCount: () => draws,
    getCamera: () => camera,
    requestFrame: () => {},
  });
  t.after(() => {
    scene.dispose();
    for (const [k, descriptor] of saved)
      if (descriptor) Object.defineProperty(globalThis, k, descriptor);
      else delete globalThis[k];
  });
  return {
    scene,
    changes,
    overlays: () => overlays,
    add: (name, groupReady) => scene.reveal(() => changes.push(name), { groupReady }),
    tick(n = 1) {
      while (n--) {
        now += 16.7;
        for (const fn of callbacks.splice(0)) fn(now);
      }
    },
    draw() {
      draws++;
      scene.frameDrawn();
    },
  };
}
for (const stage of [0, 1, 2, 3])
  test("a visit releases detail exactly once after " + stage + " animation ticks and leaves no empty fade", async (t) => {
    const { scene, changes, overlays, add, tick, draw } = rig(t);
    const a = add("bed"),
      b = add("garden");
    tick(stage);
    assert.deepEqual(changes, []);
    scene.finishReveals();
    assert.deepEqual(changes, ["bed", "garden"]);
    await Promise.all([a, b]);
    tick(22);
    draw();
    assert.equal(overlays(), 0);
    assert.deepEqual(changes, ["bed", "garden"]);
  });
test("the visit hold leaves a camera change and a new reveal after cancellation on their own frames", async (t) => {
  const { scene, changes, overlays, add, tick, draw } = rig(t);
  const old = add("entry");
  tick(2);
  const camera = scene.after(() => changes.push("turn"), { onFade: () => changes.push("turned") });
  scene.finishReveals();
  const later = add("study");
  await old;
  assert.deepEqual(changes, ["entry"]);
  tick();
  draw();
  await camera;
  assert.deepEqual(changes, ["entry", "turn", "turned"]);
  assert.equal(overlays(), 1);
  tick();
  draw();
  await later;
  assert.deepEqual(changes, ["entry", "turn", "turned", "study"]);
  tick(20);
  draw();
  assert.deepEqual(changes, ["entry", "turn", "turned", "study"]);
});
test("normal room details still share one dissolve at the next drawn frame", async (t) => {
  const { changes, add, tick, draw, overlays } = rig(t);
  const first = add("shelf");
  tick();
  const second = add("lamp");
  tick(3);
  assert.deepEqual(changes, []);
  draw();
  await Promise.all([first, second]);
  assert.deepEqual(changes, ["shelf", "lamp"]);
  assert.equal(overlays(), 1);
});

test("a sibling finishing its uploads after the still frames joins the same dissolve", async (t) => {
  const { changes, add, tick, draw, overlays } = rig(t);
  let ready = false;
  const first = add("stair", () => ready);
  tick(15);
  draw();
  assert.deepEqual(changes, []);
  assert.equal(overlays(), 0);
  ready = true;
  const last = add("bar", () => ready);
  tick();
  draw();
  await Promise.all([first, last]);
  assert.deepEqual(changes, ["stair", "bar"]);
  assert.equal(overlays(), 1);
});

test("a failed sibling costs at most 400 ms before the next draw", async (t) => {
  const { changes, add, tick, draw, overlays } = rig(t);
  const first = add("stair", () => false);
  tick(23);
  draw();
  assert.deepEqual(changes, []);
  tick();
  draw();
  await first;
  assert.deepEqual(changes, ["stair"]);
  assert.equal(overlays(), 1);
  const solo = add("lamp", () => true);
  tick(2);
  draw();
  await solo;
  assert.deepEqual(changes, ["stair", "lamp"]);
});

for (const reduced of [false, true])
  test((reduced ? "reduced motion" : "a guided visit") + " bypasses unfinished uploads", async (t) => {
    const { scene, changes, add, tick, draw, overlays } = rig(t, reduced);
    const first = add("stair", () => false);
    if (!reduced) {
      tick(5);
      scene.finishReveals();
    }
    await first;
    tick(30);
    draw();
    assert.deepEqual(changes, ["stair"]);
    assert.equal(overlays(), 0);
  });
