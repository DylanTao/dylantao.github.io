import assert from "node:assert/strict";
import { test } from "node:test";

test("volume steps keep the level and labels in sync without measuring or rebuilding the album panel", async () => {
  const counts = { waveWidth: 0, sleeves: 0, transport: 0, storageReads: 0 };
  const listeners = {};
  const nodes = new Map();
  const node = (name) => {
    if (!nodes.has(name)) nodes.set(name, element());
    return nodes.get(name);
  };
  function element() {
    const attrs = new Map();
    return {
      dataset: {},
      style: { setProperty() {}, removeProperty() {} },
      addEventListener() {},
      getAttribute: (key) => attrs.get(key),
      setAttribute: (key, value) => attrs.set(key, value),
      hasAttribute: (key) => attrs.has(key),
      removeAttribute: (key) => attrs.delete(key),
      toggleAttribute: (key, on) => (on ? attrs.set(key, "") : attrs.delete(key)),
      closest: node,
      querySelector: node,
      querySelectorAll: (selector) => {
        if (selector === "template[data-recording]") counts.sleeves++;
        return [];
      },
      append(...children) {
        this.firstElementChild = children[0];
        this.lastElementChild = children.at(-1);
      },
      replaceChildren() {},
      decode: () => Promise.resolve(),
      getBoundingClientRect() {
        counts.waveWidth++;
        return { width: 302 };
      },
    };
  }
  const button = node("[data-sound-toggle]");
  button.setAttribute = () => counts.transport++;
  const world = { id: "realistic", name: "Daylight", music: "The Water on the Sill" };
  const window = {
    siteArt: { worlds: [world], look: world.id, publicId: (id) => id },
    addEventListener(name, fn) {
      (listeners[name] ||= []).push(fn);
    },
    dispatchEvent(event) {
      for (const fn of listeners[event.type] || []) fn(event);
    },
  };
  let pulse = 0;
  const document = {
    visibilityState: "visible",
    readyState: "loading",
    documentElement: element(),
    addEventListener() {},
    querySelector: () => null,
    querySelectorAll: (selector) => [node(selector)],
    createElement: element,
  };
  const fake = {
    window,
    document,
    location: { search: "" },
    navigator: { connection: { saveData: true } },
    localStorage: {
      getItem() {
        counts.storageReads++;
        return null;
      },
      setItem() {},
    },
    CustomEvent: class {
      constructor(type, { detail }) {
        this.type = type;
        this.detail = detail;
      }
    },
    MutationObserver: class {
      observe() {}
    },
    matchMedia: () => ({ matches: false }),
    requestAnimationFrame: () => ++pulse,
    cancelAnimationFrame: () => (pulse = 0),
  };
  const before = Object.getOwnPropertyDescriptors(globalThis);
  try {
    for (const [name, value] of Object.entries(fake)) Object.defineProperty(globalThis, name, { configurable: true, value });
    await import("../assets/js/site-sound.mjs");
    window.siteSound = globalThis.siteSound;
    await import("../assets/js/site-media.mjs");
    assert.equal(counts.waveWidth, 1);
    assert.ok(counts.transport > 0);
    let events = 0;
    window.addEventListener("siteSoundChange", ({ detail }) => {
      if (detail) events++;
    });
    const previous = { ...counts };
    for (let i = 99; i >= 0; i--) {
      window.siteSound.setVolume(i / 100);
      const text = i ? i + "%" : "Off";
      assert.equal(node("[data-volume-slider]").getAttribute("aria-valuetext"), text);
      assert.equal(node("[data-volume-number]").textContent, text);
    }
    assert.equal(events, 100);
    assert.deepEqual(counts, previous);
    const evidence = window.siteSound.evidence;
    window.siteSound.evidence = () => ({ ...evidence(), musicOn: true });
    world.music = "Other track";
    window.dispatchEvent({ type: "siteSoundChange" });
    assert.equal(node("[data-art-piece]").textContent, world.music);
    assert.equal(counts.waveWidth, previous.waveWidth + 1);
    assert.equal(pulse, 0);
    window.siteSound.setVolume(0.4);
    assert.equal(pulse, 1);
    window.siteSound.setVolume(0);
    assert.equal(pulse, 0);
  } finally {
    for (const name of [...Object.keys(fake), "siteSound"]) {
      if (before[name]) Object.defineProperty(globalThis, name, before[name]);
      else delete globalThis[name];
    }
  }
});
