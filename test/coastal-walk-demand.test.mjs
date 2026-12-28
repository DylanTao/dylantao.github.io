import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// Compare module identity using the exact URL a new controller imports, including the cache key.
const controller = new URL("../assets/js/home-scene/controller.mjs", import.meta.url);
const entry = readFileSync(controller, "utf8").match(/from "(\.\/walk-entry\.mjs[^"]*)"/)[1];
const { createWalkMode } = await import(new URL(entry, controller));

// Hold just the ES module. The button, keyboard, gamepad edge detector and busy
// state are the site code. Physical movement has separate native/browser tests.
function setup(t) {
  const requests = [],
    announcements = [],
    hints = [],
    entries = [],
    controllers = [];
  const win = new EventTarget(),
    button = new EventTarget(),
    canvas = new EventTarget();
  const label = {},
    attributes = new Map();
  let fullscreen = false,
    poll,
    focus = 0;
  const previousDocument = globalThis.document;
  globalThis.document = {
    createElement: () => ({ append() {}, remove() {}, setAttribute() {}, isConnected: true, dataset: {}, style: { setProperty() {} } }),
  };
  win.setInterval = (fn) => {
    poll = fn;
    return 1;
  };
  win.clearInterval = () => (poll = null);
  Object.assign(button, {
    setAttribute: (name, value) => attributes.set(name, value),
    removeAttribute: (name) => attributes.delete(name),
    classList: { toggle() {} },
    querySelector: () => label,
  });
  canvas.ownerDocument = { defaultView: win };
  canvas.focus = () => focus++;
  const controls = createWalkMode(
    {
      stage: { querySelector: () => button },
      canvas,
      container: { append() {} },
      isFullscreen: () => fullscreen,
      isReady: () => true,
      viewReady: () => true,
      getConfig: () => ({ walk: { places: {} }, rooms: [{ id: "sleep" }] }),
      announce: (text) => announcements.push(text),
      hint: (text) => hints.push(text),
      requestFrame() {},
    },
    (attempt) => new Promise((resolve, reject) => requests.push({ attempt, resolve, reject }))
  );
  const loaded = {
    createWalkControls({ gamepads }) {
      let destination = null;
      const instance = {
        active: false,
        gamepads,
        enter() {
          entries.push(destination);
          this.active = true;
        },
        exit() {
          this.active = false;
        },
        toggle() {
          if (this.active) this.exit();
          else this.enter();
        },
        chooseDestination(id) {
          destination = id;
        },
        prewarm() {},
        suspendInput() {},
        dispose() {},
      };
      controllers.push(instance);
      return instance;
    },
  };
  t.after(() => {
    controls.dispose();
    globalThis.document = previousDocument;
  });
  return {
    controls,
    requests,
    announcements,
    hints,
    entries,
    controllers,
    label,
    win,
    fullscreen(value) {
      fullscreen = value;
      if (value) controls.prewarm();
      else controls.exit();
    },
    key(fields = {}) {
      const event = Object.assign(new Event("keydown", { cancelable: true }), { key: "v", ...fields });
      canvas.dispatchEvent(event);
      return event.defaultPrevented;
    },
    click() {
      button.dispatchEvent(new Event("click"));
    },
    busy: () => attributes.has("aria-busy"),
    focus: () => focus,
    poll: () => poll?.(),
    async finish() {
      requests.at(-1).resolve(loaded);
      await Promise.resolve();
    },
  };
}

test("an older cached scene controller can still import the Walk entry point", async () => {
  const legacy = await import("../assets/js/home-scene/walk-controls.mjs?v=shore-20261224");
  assert.equal(legacy.createWalkMode, createWalkMode);
});

test("a room chosen in the embed survives the first full-screen Walk, including a held V", async (t) => {
  const s = setup(t);
  assert.equal(s.controls.chooseDestination("sleep"), true);
  assert.equal(s.controls.chooseDestination("unknown"), false);
  assert.equal(s.label.textContent, "Walk here");
  s.controls.prewarm();
  assert.equal(s.key(), false);
  assert.equal(s.requests.length, 0);
  s.fullscreen(true);
  assert.equal(s.key({ metaKey: true }), false);
  assert.equal(s.key(), true);
  s.key({ repeat: true });
  assert.equal(s.requests.length, 1);
  assert.ok(s.busy());
  await s.finish();
  assert.deepEqual(s.entries, ["sleep"]);
  assert.equal(s.busy(), false);
  s.key();
  s.click();
  assert.deepEqual(s.entries, ["sleep", "sleep"]);
  assert.equal(s.requests.length, 1);
});

for (const action of ["second press", "leave", "room", "modal", "dispose"]) {
  test(`a pending Walk is cancelled on ${action}, even if its module arrives late`, async (t) => {
    const s = setup(t);
    s.fullscreen(true);
    s.click();
    assert.equal(s.focus(), 1);
    assert.ok(s.busy());
    if (action === "second press") s.key();
    if (action === "leave") s.fullscreen(false);
    if (action === "room") s.controls.chooseDestination("sleep");
    if (action === "modal") s.controls.suspendInput(true);
    if (action === "dispose") s.controls.dispose();
    await s.finish();
    assert.equal(s.busy(), false);
    assert.equal(s.announcements.at(-1), null);
    assert.deepEqual(s.entries, []);
    if (action === "leave" || action === "dispose") assert.equal(s.controllers.length, 0);
    if (action === "modal") {
      s.click();
      assert.deepEqual(s.entries, []);
      s.controls.suspendInput(false);
      s.click();
      assert.deepEqual(s.entries, [null]);
    }
  });
}

test("a failed fetch releases the button and a fresh request can enter once", async (t) => {
  const s = setup(t);
  s.fullscreen(true);
  s.click();
  s.requests[0].reject(new Error("offline"));
  await Promise.resolve();
  assert.match(s.hints[0], /try walk again/i);
  assert.equal(s.busy(), false);
  s.click();
  assert.deepEqual(
    s.requests.map((r) => r.attempt),
    [0, 1]
  );
  await s.finish();
  assert.deepEqual(s.entries, [null]);
});

test("controller Y starts Walk once across module delivery", async (t) => {
  const s = setup(t);
  const navigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: { getGamepads: () => [{ buttons: [null, null, null, { pressed: true }] }] },
  });
  t.after(() => {
    if (navigator) Object.defineProperty(globalThis, "navigator", navigator);
    else delete globalThis.navigator;
  });
  s.win.dispatchEvent(new Event("gamepadconnected"));
  s.fullscreen(true);
  s.poll();
  s.poll();
  assert.equal(s.busy(), true);
  await s.finish();
  assert.equal(s.controllers[0].gamepads.poll().toggled, false);
  assert.deepEqual(s.entries, [null]);
});
