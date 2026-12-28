import test from "node:test";
import assert from "node:assert/strict";
import { DUH_PIECES } from "../assets/js/companion/duh-life.mjs";
import {
  DUH_ACTS,
  DUH_ACTIVITIES,
  createDuhPlayer,
  sampleDuhAct,
  duhLimbReach,
  duhActBounds,
  makeDuhClimb,
} from "../assets/js/companion/duh-acts.mjs";

const activities = DUH_ACTIVITIES.map((name) => DUH_ACTS[name]);

test("each activity is a composed piece of 5 to 12 seconds that starts and ends at rest", () => {
  for (const act of activities) {
    assert.ok(act.duration >= 5 && act.duration <= 12, `${act.name} lasts ${act.duration}`);
    for (const t of [0, act.duration]) {
      const pose = sampleDuhAct(act, t);
      const [dx, dy, tilt, squash] = pose.body;
      // The climb ends seated on its edge; everything else ends where it started.
      if (act.name !== "climb") assert.ok(Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01 && Math.abs(squash) < 0.01, `${act.name} at ${t}`);
      assert.ok(Math.abs(Math.sin(pose.body[4])) < 1e-6, `${act.name} ends upright`);
      if (act.name !== "muse") assert.ok(Math.abs(tilt) < 0.01);
      assert.equal(pose.prop, null, `${act.name} puts its prop away`);
    }
  }
});

test("keys are in order and every planted hand or foot is within reach of its limb", () => {
  for (const act of Object.values(DUH_ACTS)) {
    for (let i = 1; i < act.keys.length; i++) assert.ok(act.keys[i].t > act.keys[i - 1].t, `${act.name} key ${i}`);
    for (const key of act.keys) {
      const pose = sampleDuhAct(act, key.t);
      if (pose.show < 0.5) continue;
      for (const r of duhLimbReach(pose))
        if (r.pinned) assert.ok(r.length <= r.max * 1.06, `${act.name} at ${key.t}: ${r.kind} ${r.length.toFixed(1)}`);
    }
  }
});

test("no pose twitches: between samples 1/60 s apart nothing jumps", () => {
  for (const act of activities) {
    let previous = sampleDuhAct(act, 0);
    for (let t = 1 / 60; t <= act.duration; t += 1 / 60) {
      const pose = sampleDuhAct(act, t);
      const jump = Math.max(
        Math.abs(pose.body[0] - previous.body[0]),
        Math.abs(pose.body[1] - previous.body[1]),
        ...pose.arms.map((p, i) => Math.hypot(p[0] - previous.arms[i][0], p[1] - previous.arms[i][1]) * 0.5)
      );
      // About 22 px a frame is a fast throw of the arm; a cut would be far more.
      assert.ok(jump < 22, `${act.name} jumps ${jump.toFixed(1)} px at ${t.toFixed(2)}`);
      previous = pose;
    }
  }
});

test("heel and toe keeps a foot planted through each kick and speeds up on the return", () => {
  const act = DUH_ACTS["heel-toe"];
  for (const flip of [1, -1]) {
    const contacts = [];
    let previous = [false, false];
    for (let tick = 24; tick <= 369; tick++) {
      const { legs } = sampleDuhAct(act, tick / 60, { flip });
      assert.ok(legs.some(([x, y, pin]) => pin && Math.abs(x) === 10 && y === 30));
      const out = legs.map(([x, y]) => Math.abs(x) > 24 && y > 29);
      out.forEach((extended, i) => {
        if (extended && !previous[i]) contacts.push({ side: i, tick });
      });
      previous = out;
    }
    assert.deepEqual(
      contacts.map((c) => c.side),
      flip === 1 ? [0, 1, 0, 1] : [1, 0, 1, 0]
    );
    assert.ok(contacts[3].tick - contacts[2].tick < contacts[1].tick - contacts[0].tick);
  }
});

test("the body wave passes from wrist to wrist through a dip, then reverses with both feet still", () => {
  const act = DUH_ACTS["body-wave"];
  for (const [start, side] of [
    [0.48, 0],
    [3.08, 1],
  ]) {
    const from = sampleDuhAct(act, start + 0.7);
    const dip = sampleDuhAct(act, start + 1.37);
    const to = sampleDuhAct(act, start + 2.06);
    assert.ok(from.arms[side][1] < -40 && from.arms[1 - side][1] > -15);
    assert.ok(to.arms[1 - side][1] < -40 && to.arms[side][1] > -15);
    assert.ok(dip.body[1] >= Math.max(from.body[1], to.body[1]) + 3);
    assert.ok(from.gaze[0] * to.gaze[0] < 0);
    for (let t = start; t < start + 2.6; t += 1 / 60) {
      assert.deepEqual(sampleDuhAct(act, t).legs, [
        [-10, 30, 1],
        [10, 30, 1],
      ]);
    }
  }
});

test("a mirrored piece swaps sides and keeps each limb on its own side", () => {
  const act = DUH_ACTS.cooking;
  const pose = sampleDuhAct(act, 1.65),
    mirror = sampleDuhAct(act, 1.65, { flip: -1 });
  assert.deepEqual(mirror.arms[0].slice(0, 2), [-pose.arms[1][0], pose.arms[1][1]]);
  assert.equal(mirror.prop.at, "h0");
  assert.equal(mirror.body[2], -pose.body[2]);
});

test("the player plays by name at its tempo, ends once, and loops music on the beat", () => {
  const player = createDuhPlayer();
  assert.equal(player.play("no-such-piece"), false);
  assert.equal(player.play("ballet", { tempo: 2 }), true);
  let pose,
    frames = 0;
  do {
    pose = player.step(1 / 60);
    frames++;
  } while (pose && !pose.done);
  assert.ok(Math.abs(frames / 60 - DUH_ACTS.ballet.duration / 2) < 0.05);
  assert.equal(player.step(1 / 60), null);
  // Still: the pose holds where it is.
  player.play("workout");
  player.step(0.5);
  const held = player.step(5, { still: true });
  assert.ok(Math.abs(held.t - 0.5) < 1e-9);
  // A loop at 120 bpm: one beat is half a second, and it never ends by itself.
  player.play("music-strum", { bpm: 120, hold: "guitar" });
  const a = player.step(0);
  assert.equal(a.prop.k, "guitar");
  for (let i = 0; i < 600; i++) pose = player.step(1 / 60);
  assert.ok(pose.loop && !pose.done);
  assert.ok(Math.abs(pose.beat - 20) < 1e-6);
});

test("the seated sway comes back to the same shoulder in one bar, with both feet planted", () => {
  const act = DUH_ACTS["music-sway"];
  const scores = Object.values(DUH_PIECES).filter((piece) => piece.hold === "sway");
  assert.equal(new Set(scores.map((piece) => piece.title)).size, 2);
  for (const { bpm, meter } of scores) {
    assert.equal(act.beats, meter);
    assert.equal(act.duration, meter);
    const player = createDuhPlayer();
    player.play(act, { bpm, hold: "sway" });
    const start = player.step(0);
    for (let i = 1; i <= 120; i++) {
      const pose = player.step((60 * meter) / (120 * bpm));
      assert.deepEqual(pose.legs, start.legs);
      if (i === 60) assert.ok(pose.body[0] > 2.99);
      if (i === 120) assert.ok(Math.abs(pose.body[0] - start.body[0]) < 1e-6);
    }
    assert.deepEqual(sampleDuhAct(act, 0).arms, sampleDuhAct(act, meter).arms);
  }
});

test("the space each piece needs is known before it starts", () => {
  for (const act of activities) {
    const b = duhActBounds(act);
    assert.ok(b.left < -28 && b.right > 28 && b.top <= -29 && b.bottom >= 32, act.name);
  }
  assert.ok(duhActBounds(DUH_ACTS["street-dance"], -1).left <= -duhActBounds(DUH_ACTS["street-dance"]).right + 1);
});

test("a climb measured on the page ends seated on that edge", () => {
  for (const [H, W] of [
    [100, 24],
    [140, 40],
    [200, 60],
  ]) {
    const act = makeDuhClimb(H, W);
    const end = sampleDuhAct(act, act.duration);
    assert.deepEqual([Math.round(end.body[0]), Math.round(end.body[1])], [act.ends.x, act.ends.y]);
    // The edge is H above the ground, which is 30 below the centre; seated, the centre is 21 above it.
    assert.equal(act.ends.sit.y, 30 - H);
    assert.equal(act.ends.y, 30 - H - 21);
    for (const key of act.keys)
      for (const r of duhLimbReach(sampleDuhAct(act, key.t))) if (r.pinned) assert.ok(r.length <= r.max * 1.08, `${H}x${W} at ${key.t}`);
  }
});
