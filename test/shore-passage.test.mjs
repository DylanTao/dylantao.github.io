import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createShorePassage } from "../assets/js/home-scene/shore-passage.mjs";

const { cliffLift } = JSON.parse(readFileSync(new URL("../assets/models/home/manifest.json", import.meta.url)));
const landing = [-13.51, -6.45, -10.86];
const corner = [-13.51, -6.45, -12.96];
const steps = [-11.6, -6.69, -12.96];
const sand = [-10.75, -6.7, -12.96];
const pose = (position, yaw) => ({ active: true, grounded: true, position, yaw });

test("both upper landing approaches give a turn, then leave the visitor free to look around", () => {
  const caption = createShorePassage(cliffLift);
  const top = cliffLift.stops.top;
  const at = Object.freeze([top.pad.min[0] + 0.63, top.height, cliffLift.center[1]]);
  const look = (degrees) => caption(Object.freeze(pose(at, (degrees * Math.PI) / 180)));
  assert.equal(look(0), "Terrace to your left");
  assert.equal(look(22), "Terrace to your left");
  assert.equal(look(26), null);
  assert.equal(look(90), null);
  assert.equal(look(158), null);
  assert.equal(look(179), "Booth to your right");
  assert.equal(look(-158), "Booth to your right");
  assert.equal(look(-154), null);
  assert.equal(look(-90), null);
  assert.equal(look(540), "Booth to your right");
  assert.equal(caption(null), null);
  assert.equal(look(158), null);
  for (const p of [
    [top.pad.max[0] + 0.01, at[1], at[2]],
    [at[0], at[1], top.pad.min[1] - 0.01],
    [at[0], at[1] + 0.2, at[2]],
  ]) {
    assert.equal(caption(pose(p, Math.PI)), null);
  }
  for (const reason of [{ active: false }, { wet: true }, { grounded: false }, { waterStatus: "Wading" }]) {
    assert.equal(caption({ ...pose(at, Math.PI), ...reason }), null);
  }
  assert.equal(caption(pose(landing, Math.PI)), "Beach past the bend");
});

test("the lower landing gives a relative turn all the way to the beach and back, without steering", () => {
  const caption = createShorePassage(cliffLift);
  const rider = Object.freeze(pose(Object.freeze(landing), -Math.PI / 2));
  assert.equal(caption(rider), "Beach to your right");
  assert.equal(caption(pose(landing, Math.PI / 2)), "Beach to your left");
  assert.equal(caption(pose(landing, 0)), "Beach behind you");
  assert.equal(caption(pose(landing, -Math.PI)), "Beach past the bend");
  assert.equal(caption(pose(corner, Math.PI)), "Beach to your right");
  assert.equal(caption(pose(steps, Math.PI / 2)), "Beach ahead");
  assert.equal(caption(pose(sand, Math.PI / 2)), null);

  assert.equal(caption(pose(steps, -Math.PI / 2)), "Lift past the bend");
  assert.equal(caption(pose(corner, -Math.PI / 2)), "Lift to your left");
  assert.equal(caption(pose(landing, 2 * Math.PI)), "Lift ahead");
  assert.equal(caption(pose(landing, Math.PI / 2)), "Lift to your right");
  assert.equal(caption(pose(landing, Math.PI)), "Lift behind you");
});

test("reversing on the steps changes destination, glancing back and a small foot adjustment do not", () => {
  const caption = createShorePassage(cliffLift);
  caption(pose(landing, Math.PI));
  caption(pose(corner, Math.PI));
  caption(pose(steps, Math.PI / 2));
  assert.equal(caption(pose([-11.72, -6.69, -12.96], -Math.PI / 2)), "Beach behind you");
  assert.equal(caption(pose([-12.02, -6.57, -12.96], -Math.PI / 2)), "Lift past the bend");
  assert.equal(caption(pose([-11.6, -6.69, -12.96], Math.PI / 2)), "Beach ahead");
});

test("a small wobble near a diagonal does not keep switching the live status", () => {
  const caption = createShorePassage(cliffLift);
  const diagonal = (-3 * Math.PI) / 4;
  assert.equal(caption(pose(landing, -Math.PI / 2)), "Beach to your right");
  assert.equal(caption(pose(landing, diagonal - 0.02)), "Beach to your right");
  assert.equal(caption(pose(landing, diagonal - 0.16)), "Beach past the bend");
  assert.equal(caption(pose(landing, diagonal + 0.02)), "Beach past the bend");
  // A large turn onto another diagonal should update on the first read and stay there.
  assert.equal(caption(pose(landing, Math.PI / 4 + 0.02)), "Beach to your left");
  assert.equal(caption(pose(landing, Math.PI / 4 - 0.02)), "Beach to your left");
});

test("stay quiet away from the passage and yield to swimming, riding and leaving Walk", () => {
  assert.equal(createShorePassage(null), null);
  const caption = createShorePassage(cliffLift);
  for (const position of [sand, [-13.51, 0, -10.86], [-13.51, -6.45, -9.63], [-12, -6.58, -11.1], [-13.51, -6.45, -14]]) {
    assert.equal(caption(pose(position, 0)), null);
  }
  for (const override of [{ active: false }, { grounded: false }, { wet: true }, { waterStatus: "Wading · Pacific" }]) {
    assert.equal(caption({ ...pose(landing, 0), ...override }), null);
  }
  caption(pose(steps, -Math.PI / 2));
  caption(pose(landing, 0));
  assert.equal(caption(null), null);
  assert.equal(caption(pose(landing, -Math.PI / 2)), "Beach to your right");
});
