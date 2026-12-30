import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../assets/js/home-desk/desk.mjs", import.meta.url), "utf8");
// A real desk visit with a deferred renderer. Leave onChange until a later frame:
// losing the pointer may precede the first paint of the lifted cup.
function desk() {
  const el = () =>
    Object.assign(new EventTarget(), {
      dataset: {},
      style: { setProperty() {} },
      classList: { toggle() {}, add() {} },
      offsetLeft: 0,
      offsetTop: 0,
      offsetWidth: 60,
      offsetHeight: 60,
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 60, height: 60 }),
    });
  const win = el(),
    document = el(),
    button = el(),
    stage = el(),
    spot = el();
  const elements = {
    "[data-home-record-console]": el(),
    "[data-home-desk-mug]": button,
    "[data-home-desk-mug-canvas]": el(),
    "[data-home-desk-mug-spot]": spot,
  };
  document.querySelector = () => stage;
  stage.querySelector = (selector) => elements[selector];
  stage.querySelectorAll = (selector) => (selector === "[data-home-desk-tilt]" ? [spot] : []);
  const calls = [],
    timers = new Set();
  const mug = {
    resize() {},
    setView() {},
    setDesk() {},
    setHover(value) {
      mug.hover = value;
    },
    grab: () => calls.push("grab"),
    release: () => calls.push("release"),
    putDown() {
      this.peeking = false;
      calls.push("down");
    },
    drag: () => calls.push("drag"),
    peek() {
      this.peeking = true;
      calls.push("peek");
    },
  };
  let deliver;
  const renderer = new Promise((resolve) => {
    deliver = resolve;
  });
  vm.runInNewContext(source.replace(/import\(new URL\(.*?import\.meta\.url\)\.href\)/g, "renderer"), {
    document,
    window: win,
    addEventListener: win.addEventListener.bind(win),
    performance,
    navigator: {},
    console,
    matchMedia: el,
    MutationObserver: class {
      observe() {}
    },
    DOMMatrixReadOnly: class {
      e = 0;
      f = 0;
    },
    getComputedStyle: () => ({ transform: "none", getPropertyValue: () => "" }),
    requestAnimationFrame: () => 1,
    setTimeout: (fn) => {
      timers.add(fn);
      return fn;
    },
    clearTimeout: (fn) => timers.delete(fn),
    renderer,
  });
  const pointer = (type, x = 0) => button.dispatchEvent(Object.assign(new Event(type), { pointerId: 1, clientX: x, clientY: 5 }));
  return {
    calls,
    pointer,
    mug,
    async ready() {
      deliver({ DRINKS: { coffee: {} }, createDeskMug: () => mug });
      assert.equal(await win.homeDesk.ensureMug(), mug);
    },
    tick() {
      for (const fn of timers) {
        timers.delete(fn);
        fn();
      }
    },
    interrupt(type) {
      if (type === "visibilitychange") {
        document.hidden = true;
        document.dispatchEvent(new Event(type));
        document.hidden = false;
      } else win.dispatchEvent(new Event(type));
    },
    escape() {
      const event = Object.assign(new Event("keydown", { cancelable: true }), { key: "Escape" });
      win.dispatchEvent(event);
      return event.defaultPrevented;
    },
  };
}

for (const type of ["blur", "visibilitychange", "pagehide"]) {
  test(type + " cancels a short tap before its first frame", async () => {
    const d = desk();
    await d.ready();
    d.pointer("pointerdown");
    d.pointer("pointerup");
    await Promise.resolve();
    d.interrupt(type);
    assert.deepEqual(d.calls, ["peek", "down"]);
  });
  test(type + " cancels the long press before the lift and allows another tap", async () => {
    const d = desk();
    await d.ready();
    d.pointer("pointerdown");
    await Promise.resolve();
    d.interrupt(type);
    d.tick();
    d.pointer("pointerup");
    await Promise.resolve();
    assert.deepEqual(d.calls, []);
    d.pointer("pointerdown");
    d.pointer("pointerup");
    await Promise.resolve();
    assert.deepEqual(d.calls, ["peek"]);
  });
  test(type + " returns the held mug even before the renderer reports a lift", async () => {
    const d = desk();
    await d.ready();
    d.pointer("pointerdown");
    d.pointer("pointerenter");
    d.pointer("pointermove", 11);
    d.interrupt(type);
    d.pointer("pointermove", 22);
    d.pointer("pointerup");
    assert.deepEqual(d.calls, ["grab", "drag", "down"]);
    assert.equal(d.mug.hover, false);
  });
}
test("back from another app cannot revive a tap waiting for WebGL", async () => {
  const d = desk();
  d.pointer("pointerdown");
  d.pointer("pointerup");
  d.interrupt("blur");
  await d.ready();
  d.tick();
  assert.deepEqual(d.calls, []);
});
test("Escape cancels the mug gesture before the record player can close", async () => {
  const d = desk();
  await d.ready();
  d.pointer("pointerdown");
  await Promise.resolve();
  d.tick();
  assert.equal(d.escape(), true);
  d.pointer("pointerup");
  await Promise.resolve();
  assert.deepEqual(d.calls, ["grab", "down"]);
  assert.equal(d.escape(), false);
});
test("Escape before pickup does not turn the eventual pointerup into a spill", async () => {
  const d = desk();
  d.pointer("pointerdown");
  assert.equal(d.escape(), true);
  await d.ready();
  d.tick();
  d.pointer("pointerup");
  await Promise.resolve();
  assert.deepEqual(d.calls, []);
});
test("ordinary release and pointer cancellation still end a drag", async () => {
  const d = desk();
  await d.ready();
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    d.pointer("pointerdown");
    d.pointer("pointermove", 9);
    d.pointer(type);
    await Promise.resolve();
  }
  assert.deepEqual(d.calls, Array(3).fill(["grab", "drag", "release"]).flat());
});
