import assert from "node:assert/strict";
import { test } from "node:test";
import { spring } from "../assets/js/site-motion.mjs";

for (const hz of [60, 120]) {
  test(`a resting glass highlight sleeps at ${hz}Hz, then moves and fades on leave`, async () => {
    const listeners = {};
    const styles = new Map();
    const media = {};
    let frames = [];
    let now = 0;
    let writes = 0;
    let ticks = 0;
    const card = {
      isConnected: true,
      closest: (selector) => (selector.includes(".blog-card") ? card : null),
      getBoundingClientRect: () => ({ top: 0, left: 0, width: 100, height: 100 }),
      style: {
        setProperty(name, value) {
          writes++;
          styles.set(name, value);
        },
        removeProperty: (name) => styles.delete(name),
      },
    };
    const advance = (count) => {
      for (let i = 0; i < count; i++) {
        now += 1000 / hz;
        const current = frames;
        frames = [];
        ticks += current.length;
        for (const step of current) step(now);
      }
    };
    const move = (clientX) => listeners.pointermove({ target: card, pointerType: "mouse", clientX, clientY: 20 });
    const mockNavigator = typeof navigator === "undefined";
    if (mockNavigator) globalThis.navigator = { webdriver: false };
    globalThis.Element = Object;
    globalThis.document = {
      documentElement: { classList: { toggle() {}, contains: () => true }, hasAttribute: () => false },
      addEventListener: (name, fn) => (listeners[name] = fn),
    };
    globalThis.window = {
      SiteMotion: { spring },
      location: { search: "?cinematic=live" },
      addEventListener: (name, fn) => (listeners[name] = fn),
      cancelAnimationFrame: () => {
        frames = [];
      },
      matchMedia: (query) => {
        const type = query.includes("hover") ? "hover" : "motion";
        const callbacks = [];
        return (media[type] = {
          matches: type === "hover",
          addEventListener: (_, cb) => callbacks.push(cb),
          set(value) {
            this.matches = value;
            callbacks.forEach((cb) => cb());
          },
        });
      },
      requestAnimationFrame: (fn) => frames.push(fn),
    };
    try {
      await import(`../assets/js/glass-motion.mjs?idle=${hz}`);
      move(25);
      advance(hz * 2);
      assert.equal(styles.get("--glass-hover"), "1.000");
      assert.equal(styles.get("--glass-x"), "25.0%");
      ticks = writes = 0;
      advance(hz * 10);
      assert.deepEqual({ ticks, writes }, { ticks: 0, writes: 0 });
      move(50);
      move(75);
      assert.equal(frames.length, 1);
      advance(1);
      const x = parseFloat(styles.get("--glass-x"));
      assert.ok(x > 25 && x < 75, "the light resumes from its held location");
      advance(hz * 2);
      assert.equal(styles.get("--glass-x"), "75.0%");
      assert.equal(frames.length, 0);
      listeners.pointerleave();
      advance(1);
      assert.ok(parseFloat(styles.get("--glass-hover")) < 1);
      advance(hz * 2);
      assert.equal(styles.size, 0);
      assert.equal(frames.length, 0);
      for (const key of ["motion", "hover", "blur", "hidden"]) {
        move(45);
        advance(hz);
        assert.equal(styles.size, 3);
        move(75);
        if (key === "blur") listeners.blur();
        else if (key === "hidden") {
          document.hidden = true;
          listeners.visibilitychange();
          document.hidden = false;
        } else {
          media[key].set(key === "motion");
          media[key].set(key !== "motion");
        }
        assert.equal(frames.length, 0);
        assert.equal(styles.size, 0);
      }
    } finally {
      if (mockNavigator) delete globalThis.navigator;
      delete globalThis.Element;
      delete globalThis.document;
      delete globalThis.window;
    }
  });
}
