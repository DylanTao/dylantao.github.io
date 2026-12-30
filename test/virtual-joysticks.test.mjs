import test from "node:test";
import assert from "node:assert/strict";
import { getEventListeners } from "node:events";
import { createVirtualJoysticks } from "../assets/js/home-scene/virtual-joysticks.mjs";

function pointer(pad, type, pointerId, clientX, clientY) {
  pad.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { pointerId, clientX, clientY }));
}

class Element extends EventTarget {
  children = [];
  classes = new Set();
  classList = { add: (name) => this.classes.add(name), remove: (name) => this.classes.delete(name) };
  dataset = {};
  style = {};
  reads = 0;
  captured = null;
  setAttribute() {}
  remove() {}
  append(...children) {
    this.children.push(...children);
  }
  getBoundingClientRect() {
    this.reads++;
    return { ...this.rect };
  }
  setPointerCapture(id) {
    this.captured = id;
  }
  releasePointerCapture(id) {
    assert.equal(this.captured, id);
    this.captured = null;
    pointer(this, "lostpointercapture", id);
  }
}

function twinPads() {
  const win = new EventTarget();
  win.visualViewport = new EventTarget();
  let observer;
  win.ResizeObserver = class {
    watched = new Set();
    constructor(callback) {
      observer = this;
      this.notify = callback;
    }
    observe(el) {
      this.watched.add(el);
    }
    disconnect() {
      this.watched.clear();
    }
  };
  const host = new Element();
  host.ownerDocument = { defaultView: win, createElement: () => new Element() };
  const inputs = [];
  const sticks = createVirtualJoysticks(host, { onInput: (state) => inputs.push(structuredClone(state)) });
  sticks.show();
  const [left, right] = sticks.element.children;
  left.rect = { left: 12, top: 600, width: 104, height: 104 };
  right.rect = { ...left.rect, left: 274 };
  pointer(left, "pointerdown", 1, 64, 612);
  pointer(right, "pointerdown", 2, 366, 652);
  assert.equal(sticks.state.move[1], 1);
  assert.equal(sticks.state.look[0], 1);
  return { win, host, observer, sticks, inputs, left, right };
}

const still = { move: [0, 0], look: [0, 0] };

test("turning the phone with two thumbs down stops both sticks and requires fresh touches", () => {
  const { win, sticks, inputs, left, right } = twinPads();
  left.rect.top = right.rect.top = 225;
  right.rect.left = 728;
  win.dispatchEvent(new Event("resize"));
  assert.equal(sticks.active, false);
  assert.deepEqual(sticks.state, still);
  for (const pad of [left, right]) {
    assert.equal(pad.captured, null);
    assert.equal(pad.children[0].style.transform, "");
    assert.equal(pad.classes.has("is-active"), false);
  }
  pointer(left, "pointermove", 1, 92, 122);
  pointer(right, "pointermove", 2, 682, 275);
  assert.deepEqual(inputs.slice(2), [still]);
  pointer(right, "pointerdown", 3, 740, 277);
  assert.equal(sticks.state.look[0], -1);
  pointer(right, "lostpointercapture", 2);
  assert.equal(sticks.active, true);
  right.releasePointerCapture(3);
  assert.equal(sticks.active, false);
  assert.deepEqual(sticks.state, still);
});

test("resize noise preserves a held direction until a pad actually moves or changes size", () => {
  const { win, observer, sticks, inputs, left, right } = twinPads();
  pointer(left, "pointermove", 1, 64, 614);
  assert.equal(left.reads, 1, "ordinary thumb motion does not measure layout");
  const moving = structuredClone(sticks.state);
  left.rect.left += 0.1; // Subpixel rounding on a viewport adjustment.
  win.dispatchEvent(new Event("resize"));
  win.visualViewport.dispatchEvent(new Event("resize"));
  assert.ok(observer.watched.has(left) && observer.watched.has(right));
  observer.notify();
  assert.deepEqual(sticks.state, moving);
  assert.equal(inputs.length, 3);
  assert.equal(left.captured, 1);
  assert.equal(right.captured, 2);
  right.rect.width = right.rect.height = 120;
  observer.notify();
  assert.deepEqual(inputs.slice(3), [still]);
  assert.equal(sticks.active, false);
});

test("a viewport shift can cancel both thumbs even when capture is unavailable", () => {
  const { win, sticks, left, right } = twinPads();
  left.releasePointerCapture(1);
  left.setPointerCapture = left.releasePointerCapture = () => {
    throw new Error("No active pointer");
  };
  pointer(left, "pointerdown", 3, 64, 612);
  left.rect.top -= 35;
  win.visualViewport.dispatchEvent(new Event("resize"));
  assert.equal(sticks.active, false);
  assert.equal(right.captured, null);
  assert.deepEqual(sticks.state, still);
});

test("capture loss remains local, hiding releases the other thumb and disposal detaches listeners", () => {
  const { win, observer, sticks, inputs, left, right } = twinPads();
  left.releasePointerCapture(1);
  assert.deepEqual(sticks.state.move, [0, 0]);
  assert.equal(sticks.state.look[0], 1);
  sticks.hide();
  assert.equal(right.captured, null);
  assert.deepEqual(sticks.state, still);
  sticks.show();
  pointer(left, "pointerdown", 4, 65, 611);
  sticks.dispose();
  assert.equal(left.captured, null);
  assert.deepEqual(sticks.state, still);
  assert.equal(observer.watched.size, 0);
  for (const target of [win, win.visualViewport]) assert.equal(getEventListeners(target, "resize").length, 0);
  const before = inputs.length;
  pointer(left, "pointerdown", 5, 65, 611);
  assert.equal(inputs.length, before);
});
