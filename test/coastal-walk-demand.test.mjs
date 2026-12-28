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
    opening = false,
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
      viewReady: () => !opening,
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
        evidence() {
          return { active: this.active, pendingEntry: false };
        },
        cancelEntry() {},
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
    open(id = "sleep") {
      opening = true;
      return controls.beginOpening(id);
    },
    finishView(id = "sleep", { failed = false } = {}) {
      const requested = controls.finishOpening();
      opening = false;
      if (failed) return;
      controls.chooseDestination(id);
      if (requested === id) controls.startHere(id);
    },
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

for (const order of ["already loaded", "module first", "room first"]) {
  test(`Walk waits for the chosen room and the controls exactly once (${order})`, async (t) => {
    const s = setup(t);
    s.fullscreen(true);
    if (order === "already loaded") await s.finish();
    assert.equal(s.open(), true);
    s.key();
    s.key({ repeat: true });
    if (order === "module first") await s.finish();
    assert.equal(s.busy(), true);
    assert.equal(s.controls.evidence().pendingEntry, true);
    assert.deepEqual(s.entries, []);
    s.finishView();
    if (order === "room first") {
      assert.equal(s.busy(), true);
      assert.deepEqual(s.entries, []);
      await s.finish();
    }
    assert.deepEqual(s.entries, ["sleep"]);
    assert.equal(s.busy(), false);
    assert.equal(s.requests.length, 1);
  });
}

for (const action of ["second press", "modal", "leave", "replace", "failed view", "dispose"]) {
  test(`a room opening cannot replay Walk after ${action}`, async (t) => {
    const s = setup(t);
    s.fullscreen(true);
    await s.finish();
    s.open();
    s.click();
    assert.equal(s.busy(), true);
    if (action === "second press") s.key();
    if (action === "modal") {
      s.controls.suspendInput(true);
      s.controls.suspendInput(false);
    }
    if (action === "leave") s.fullscreen(false);
    if (action === "replace") s.open("entrance");
    if (action === "dispose") s.controls.dispose();
    s.finishView(action === "replace" ? "entrance" : "sleep", { failed: action === "failed view" });
    assert.equal(s.busy(), false);
    assert.deepEqual(s.entries, []);
  });
}

test("a view without a specific starting point keeps Walk locked", async (t) => {
  const s = setup(t);
  s.fullscreen(true);
  await s.finish();
  assert.equal(s.open(null), false);
  s.key();
  assert.equal(s.busy(), false);
  s.finishView(null);
  assert.deepEqual(s.entries, []);
});

test("early movement keys neither drop a record nor suggest cancelling a requested Walk", async (t) => {
  const s = setup(t);
  s.fullscreen(true);
  const earlyKeys = () => {
    for (const key of "wasd") assert.equal(s.key({ key }), true);
    assert.equal(s.key({ key: "D", repeat: true, code: "KeyD" }), true);
    assert.equal(s.key({ key: "d", ctrlKey: true }), false);
    assert.equal(s.key({ key: "1" }), false);
    assert.deepEqual(s.hints, []);
  };
  s.open();
  s.key();
  earlyKeys();
  await s.finish();
  earlyKeys();
  s.key();
  s.finishView();
  s.controllers[0].preparing = true;
  earlyKeys();
  s.controllers[0].preparing = false;
  assert.equal(s.key({ key: "d" }), false);
  assert.deepEqual(s.entries, []);
});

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
