import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { bindWorldMenu } from "../assets/js/home-scene/world-menu.mjs";

const theme = fs.readFileSync(new URL("../assets/js/theme.js", import.meta.url), "utf8");
const stops = [...theme.matchAll(/\{ id: "([^"]+)", name: "([^"]+)"/g)].map(([, id, name]) => ({ id, name }));

// Use the exported slider and resolve each actual preview decode by hand.
async function panel(t, { connection, reducedData = false, hidden = false } = {}) {
  const queued = [],
    decoded = [],
    hints = [],
    layers = [];
  function element(tag) {
    const attrs = new Set();
    const children = [];
    const node = {
      dataset: {},
      style: { setProperty() {} },
      addEventListener() {},
      focus() {},
      toggleAttribute() {},
      replaceChildren() {},
      setAttribute: (name) => attrs.add(name),
      removeAttribute: (name) => attrs.delete(name),
      hasAttribute: (name) => attrs.has(name),
      get firstElementChild() {
        return children[0];
      },
      get lastElementChild() {
        return children.at(-1);
      },
      append(...items) {
        for (const child of items) {
          if (children.includes(child)) children.splice(children.indexOf(child), 1);
          children.push(child);
        }
      },
      decode() {
        decoded.push(this.src);
        return new Promise((resolve, reject) => queued.push({ resolve, reject }));
      },
    };
    if (tag === "img") layers.push(node);
    return node;
  }
  const fake = {
    location: { search: "" },
    window: {},
    document: {
      hidden,
      readyState: "loading",
      addEventListener() {},
      querySelectorAll: () => [],
      querySelector: () => null,
      createElement: element,
    },
    navigator: { connection },
    matchMedia: (query) => ({ matches: reducedData && query.includes("reduced-data") }),
    Image: class {
      set src(value) {
        assert.equal(this.fetchPriority, "low");
        hints.push(value);
      }
    },
  };
  for (const [key, value] of Object.entries(fake)) {
    const before = Object.getOwnPropertyDescriptor(globalThis, key);
    t.after(() => (before ? Object.defineProperty(globalThis, key, before) : delete globalThis[key]));
    Object.defineProperty(globalThis, key, { value, configurable: true });
  }
  const { mountStyleSlider } = await import("../assets/js/site-media.mjs?test=" + encodeURIComponent(t.name));
  const picker = mountStyleSlider({ querySelector: () => element() }, stops);
  return {
    ...picker,
    decoded,
    hints,
    shown: () => layers.filter((x) => x.hasAttribute("data-shown")).map((x) => x.src),
    async finish(ok = true, index = 0) {
      const [pending] = queued.splice(index, 1);
      if (ok) pending.resolve();
      else pending.reject(new Error("image missing"));
      await Promise.resolve();
    },
  };
}

for (const options of [{ connection: { saveData: true } }, { connection: { metered: true } }, { reducedData: true }, { hidden: true }]) {
  test("style previews stay on demand for " + JSON.stringify(options), async (t) => {
    const p = await panel(t, options);
    assert.equal(p.decoded.length, 0);
    p.setOpen(true);
    await p.finish();
    assert.match(p.shown().at(0), /realistic\.webp$/);
    assert.equal(p.hints.length, 0);
    p.show("thermal");
    await p.finish();
    assert.ok(p.shown().some((src) => src.endsWith("thermal.webp")));
    assert.equal(p.hints.length, 0);
  });
}

test("closing before decode defers the other six looks until reopen", async (t) => {
  const p = await panel(t);
  p.setOpen(true);
  p.setOpen(false);
  await p.finish();
  assert.equal(p.hints.length, 0);
  p.setOpen(true);
  assert.equal(p.hints.length, 6);
  p.setOpen(false);
  p.setOpen(true);
  assert.equal(p.hints.length, 6);
  assert.equal(p.decoded.length, 1);
});

test("a closed picker follows look changes without decoding hidden pictures", async (t) => {
  const p = await panel(t);
  p.setOpen(true);
  await p.finish();
  assert.equal(p.hints.length, 6);
  p.setOpen(false);
  for (const stop of stops.slice(1)) p.show(stop.id);
  assert.equal(p.decoded.length, 1);
  p.setOpen(true);
  assert.equal(p.shown().length, 0);
  await p.finish();
  assert.ok(p.shown()[0].endsWith(stops.at(-1).id + ".webp"));
  assert.equal(p.decoded.length, 2);
});

test("failure still warms the other looks on an ordinary visit and retries on reopen", async (t) => {
  const p = await panel(t);
  p.setOpen(true);
  await p.finish(false);
  assert.equal(p.hints.length, 6);
  assert.equal(p.shown().length, 0);
  p.setOpen(false);
  p.setOpen(true);
  await p.finish();
  assert.equal(p.decoded.length, 2);
  assert.equal(p.hints.length, 6);
  assert.match(p.shown()[0], /realistic\.webp$/);
});

// The nested Drawn as button can stay expanded while the surrounding Rooms sheet is shut.
async function roomsPanel(t) {
  const p = await panel(t);
  const callbacks = new Map();
  const listen = (target, type, handler) => {
    if (!callbacks.has(target)) callbacks.set(target, {});
    const handlers = callbacks.get(target);
    (handlers[type] ||= []).push(handler);
  };
  const emit = (target, type, detail) => Promise.all(callbacks.get(target)[type].map((fn) => fn({ target, type, detail })));
  const picker = { hidden: true, replaceChildren() {} };
  const toggle = { getAttribute: () => "false", setAttribute() {} };
  const drawn = {
    querySelector: (selector) => (selector === "[data-world-drawn-toggle]" ? toggle : selector === "[data-look-picker]" ? picker : null),
  };
  const places = { open: true, dataset: {}, querySelector: () => ({ style: {} }) };
  drawn.closest = (selector) => (selector === "details:not([open])" && !places.open ? places : null);
  const nodes = { "[data-world-places]": places, "[data-world-lab]": {}, "[data-world-drawn]": drawn };
  const ui = { querySelector: (s) => nodes[s], querySelectorAll: () => [], getBoundingClientRect: () => ({ top: 600 }) };
  const stage = { querySelector: () => null, classList: { contains: () => true } };
  // Placing the sheet as it opens needs a real layout; the browser tests cover it.
  t.after(() => delete globalThis.MutationObserver);
  globalThis.MutationObserver = class {
    observe() {}
    disconnect() {}
  };
  window.siteArt = { worlds: stops, look: "realistic" };
  document.querySelector = (s) =>
    s.startsWith('script[type="module"]')
      ? { src: new URL("../assets/js/site-media.mjs?world=" + encodeURIComponent(t.name), import.meta.url).href }
      : null;
  bindWorldMenu(ui, { stage, listen });
  await emit(toggle, "pointerenter");
  await emit(toggle, "click");
  assert.equal(p.decoded.length, 1);
  return {
    ...p,
    rooms(open, deferToggle = false) {
      places.open = open;
      if (!deferToggle) return emit(places, "toggle");
    },
    change(look) {
      window.siteArt.look = look;
      return emit(window, "siteArtChange", { look });
    },
  };
}

test("closing Rooms before its picture arrives does not warm six hidden previews", async (t) => {
  const p = await roomsPanel(t);
  await p.rooms(false);
  await p.finish();
  assert.equal(p.hints.length, 0);
  await p.rooms(true);
  assert.equal(p.hints.length, 6);
  assert.equal(p.decoded.length, 1);
});

test("a decode in the gap between closing details and its toggle event stays quiet", async (t) => {
  const p = await roomsPanel(t);
  p.rooms(false, true);
  await p.finish();
  assert.equal(p.hints.length, 0);
  await p.rooms(false);
  await p.rooms(true);
  assert.equal(p.hints.length, 6);
});

test("a remote choice follows Rooms on reopen without decoding each hidden change", async (t) => {
  const p = await roomsPanel(t);
  await p.finish();
  await p.rooms(false);
  await p.change("cosmic");
  await p.change("thermal");
  assert.equal(p.decoded.length, 1);
  await p.rooms(true);
  assert.equal(p.decoded.length, 2);
  await p.finish();
  assert.equal(p.shown().length, 1);
  assert.match(p.shown()[0], /thermal\.webp$/);
});

test("an obsolete failure after closing and reopening cannot erase a newer preview", async (t) => {
  const p = await panel(t);
  p.setOpen(true);
  p.setOpen(false);
  p.show("paint");
  p.setOpen(true);
  p.show("thermal");
  await p.finish(true, 2);
  await p.finish(false);
  await p.finish(false);
  assert.equal(p.shown().length, 1);
  assert.match(p.shown()[0], /thermal\.webp$/);
  assert.equal(p.hints.length, 6);
});
