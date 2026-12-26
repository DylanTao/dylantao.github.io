import test from "node:test";
import assert from "node:assert/strict";
import { glassVisit } from "../assets/js/companion/duh-life.mjs";
import { GLASS_HELLO, sampleDuhAct, duhLimbReach } from "../assets/js/companion/duh-acts.mjs";

test("a new reader never sees a paw, including across reloads and new tabs", () => {
  const store = new Map();
  for (let i = 0; i < 12; i++)
    assert.equal(
      glassVisit(store, 100, () => 0),
      null
    );
  const first = glassVisit(store, 101, () => 0);
  const second = glassVisit(store, 101, () => 1);
  assert.equal(second(), true);
  assert.equal(first(), false);
  assert.equal(
    glassVisit(store, 101, () => 0),
    null
  );
  assert.equal(
    glassVisit(store, 100, () => 0),
    null
  );
});

test("the chance rises to a quarter and a crowded page leaves a turn unspent", () => {
  const store = new Map();
  for (let i = 0; i < 5; i++)
    assert.equal(
      glassVisit(store, i, () => 0.21),
      null
    );
  assert.ok(glassVisit(store, 5, () => 0.21));
  assert.equal(glassVisit(store, 5, () => 0.95)(), true);
  assert.equal(
    glassVisit(store, 6, () => 0.25),
    null
  );
  assert.equal(store.size, 1);
  assert.equal(JSON.parse(store.get("duh-glass")).count, 6);
});

test("missing, read-only and malformed local storage cannot trigger a visit", () => {
  const denied = () => {
    throw new Error("unavailable");
  };
  assert.equal(glassVisit({ get: denied, set: denied }, 1), null);
  const store = new Map([["duh-glass", "oops"]]);
  assert.equal(
    glassVisit(store, 1, () => 0),
    null
  );
  const claim = glassVisit(store, 2, () => 0);
  store.set = denied;
  assert.equal(claim(), false);
});

test("Duh stays planted, looks towards both paws and reaches the pane twice", () => {
  for (const flip of [-1, 1]) {
    for (let i = 0; i <= 180; i++) {
      const pose = sampleDuhAct(GLASS_HELLO, i / 60, { flip });
      assert.equal(Math.abs(pose.body[0]) + Math.abs(pose.body[1]), 0);
      for (const limb of duhLimbReach(pose)) assert.ok(limb.length <= limb.max * 1.06);
    }
    for (const t of [1.46, 2.06]) {
      const pose = sampleDuhAct(GLASS_HELLO, t, { flip });
      assert.equal(pose.gaze[0], flip);
      assert.equal(pose.arms[flip > 0 ? 1 : 0][0], flip * 43);
    }
    assert.equal(sampleDuhAct(GLASS_HELLO, GLASS_HELLO.duration, { flip }).show, 0);
  }
});
