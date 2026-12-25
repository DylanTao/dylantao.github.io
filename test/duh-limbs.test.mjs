import test from "node:test";
import assert from "node:assert/strict";
import { createDuhPendulum, createDuhGait, createDuhRig, walkProfile, DUH_LIMB } from "../assets/js/companion/duh-limbs.mjs";
import { findDuhEdges, nearestHold, hangZone, sitZone, zoneClear, cssAlpha, looksBoxy } from "../assets/js/companion/duh-edges.mjs";
import { duhLook, DUH_LOOKS } from "../assets/js/companion/duh-looks.mjs";

test("pendulum: energy falls second by second and the swing comes to rest", () => {
  const p = createDuhPendulum();
  p.set(0.6, 2, 5, 120);
  let previous = p.energy();
  for (let second = 0; second < 8; second++) {
    let peak = 0;
    for (let i = 0; i < 60; i++) {
      p.step(1 / 60);
      peak = Math.max(peak, p.energy());
    }
    assert.ok(peak <= previous + 1e-6, `energy rose in second ${second}: ${peak} > ${previous}`);
    previous = peak;
  }
  assert.ok(p.resting(), `still swinging: ${p.energy()}`);
  assert.ok(Math.abs(p.state.angle) < 0.02);
  const body = p.body(100, 50);
  assert.ok(Math.abs(body.x - 100) < 2 && Math.abs(body.y - (50 + DUH_LIMB.hang)) < 2);
});

test("pendulum: a still pose holds without swinging, and kicks are bounded", () => {
  const p = createDuhPendulum();
  p.set(0.8, 4);
  p.step(1 / 60, true);
  assert.equal(p.state.angle, 0);
  assert.equal(p.state.omega, 0);
  for (let i = 0; i < 50; i++) p.kick(5, 500);
  assert.ok(Math.abs(p.state.omega) <= 9 && Math.abs(p.state.stretchV) <= 300);
});

test("gait: a planted foot does not move until it lifts, and both feet travel with the body", () => {
  const g = createDuhGait();
  let x = 500;
  g.reset(x);
  const profile = walkProfile(-250);
  let last = g.evidence().feet;
  let steps = 0;
  for (let t = 0; t <= profile.duration + 1.5; t += 1 / 60) {
    const nx = 500 - 250 * profile.at(t);
    const vx = (nx - x) * 60;
    x = nx;
    const pose = g.update(1 / 60, x, vx);
    pose.feet.forEach((f, i) => {
      if (f.planted && last[i].planted) assert.equal(f.x, last[i].x, `planted foot ${i} slid at t=${t.toFixed(2)}`);
    });
    if (pose.landed) steps++;
    last = pose.feet;
  }
  assert.ok(steps >= 10, `only ${steps} steps for 250 px`);
  const end = g.evidence();
  assert.ok(
    end.feet.every((f) => f.planted && Math.abs(f.x - (250 + f.side * DUH_LIMB.hip[0])) < 2),
    JSON.stringify(end.feet)
  );
});

test("walk profile eases in and out at toddling speed", () => {
  const p = walkProfile(250);
  assert.equal(p.at(0), 0);
  assert.equal(p.at(p.duration), 1);
  assert.ok(p.speed <= 60 && p.speed >= 50);
  let prev = 0;
  for (let t = 0; t <= p.duration; t += 0.05) {
    const v = p.at(t);
    assert.ok(v >= prev - 1e-9);
    prev = v;
  }
  // Slow at both ends, faster in the middle.
  const early = p.at(0.1) - p.at(0),
    mid = p.at(p.duration / 2 + 0.05) - p.at(p.duration / 2 - 0.05);
  assert.ok(early < mid);
  assert.equal(walkProfile(0).at(1), 1);
});

test("rig: limbs grow in about 180 ms, tuck in about 140 ms, and a pinned hand stays put", () => {
  const rig = createDuhRig();
  const body = { x: 100, y: 100 };
  const hand = { x: 79, y: 54, pin: true };
  let pose;
  for (let i = 0; i < 6; i++) pose = rig.update(1 / 60, { body, show: 1, targets: [hand] });
  assert.ok(pose.shown > 0.4 && pose.shown < 1, `after 100 ms: ${pose.shown}`);
  for (let i = 0; i < 6; i++) pose = rig.update(1 / 60, { body, show: 1, targets: [hand] });
  assert.equal(pose.shown, 1);
  assert.deepEqual(pose.limbs[0].end, [79, 54]);
  for (let i = 0; i < 9; i++) pose = rig.update(1 / 60, { body, show: 0 });
  assert.equal(pose.shown, 0);
});

test("edge finder: a hang or a sit is refused where the body would cover text", () => {
  const view = { left: 0, top: 0, width: 1200, height: 900, barBottom: 60 };
  const card = { rect: { left: 300, right: 700, top: 300, bottom: 420 }, id: 1 };
  const bar = { rect: { left: 0, right: 1200, top: 0, bottom: 60 }, fixed: true, bar: true, id: "bar" };
  const clear = findDuhEdges([bar, card], [], view);
  assert.ok(clear.some((e) => e.kind === "hang" && e.y === 420 && e.x1 <= 330 && e.x2 >= 670));
  assert.ok(clear.some((e) => e.kind === "sit" && e.y === 300));
  assert.ok(clear.some((e) => e.bar && e.y === 60));
  // A line of text under the card's middle and a heading above it split or remove those spans.
  const line = { left: 450, right: 550, top: 440, bottom: 458 };
  const heading = { left: 280, right: 720, top: 250, bottom: 290 };
  const edges = findDuhEdges([card], [line, heading], view);
  assert.ok(!edges.some((e) => e.kind === "sit"), "sat over a heading");
  for (const e of edges.filter((e) => e.kind === "hang"))
    for (let x = e.x1; x <= e.x2; x += 4) assert.ok(zoneClear(hangZone(x, e.y), [line]), `hang at ${x} covers the line`);
  assert.ok(edges.filter((e) => e.kind === "hang").length >= 2, "the clear ends of the edge stay holdable");
  // Text inside the box itself is never under the body.
  const own = { left: 320, right: 680, top: 330, bottom: 350 };
  assert.ok(findDuhEdges([card], [own], view).some((e) => e.kind === "hang"));
  assert.ok(zoneClear(sitZone(500, 300), [own]));
});

test("edge finder: reach picks the nearest edge, within reach only", () => {
  const edges = [
    { kind: "hang", y: 420, x1: 330, x2: 670, fixed: false },
    { kind: "sit", y: 300, x1: 330, x2: 670, fixed: false },
  ];
  const hang = nearestHold(edges, 500, 420 + DUH_LIMB.hang + 8);
  assert.equal(hang.kind, "hang");
  assert.equal(hang.x, 500);
  assert.equal(nearestHold(edges, 500, 300 - 34).kind, "sit");
  assert.equal(nearestHold(edges, 900, 466), null);
  assert.equal(nearestHold(edges, 500, 700), null);
  // Cached in page coordinates: a 100 px scroll moves the edge up by 100 px.
  assert.equal(nearestHold(edges, 500, 320 + DUH_LIMB.hang, { offsetY: 100 }).kind, "hang");
});

test("boxy elements are told by what they show", () => {
  const base = { visibility: "visible", opacity: "1", backgroundImage: "none", backgroundColor: "rgba(0, 0, 0, 0)", boxShadow: "none" };
  const border = (w, c) =>
    Object.fromEntries(
      ["Top", "Right", "Bottom", "Left"].flatMap((s) => [
        [`border${s}Width`, w],
        [`border${s}Color`, c],
      ])
    );
  assert.equal(looksBoxy({ ...base, ...border("0px", "rgb(0, 0, 0)") }, "DIV"), false);
  assert.equal(looksBoxy({ ...base, ...border("1px", "rgba(155, 189, 225, 0.38)") }, "DIV"), true);
  assert.equal(looksBoxy({ ...base, ...border("0px", "x"), backgroundColor: "color(srgb 1 1 1 / 0.8)" }, "DIV"), true);
  assert.equal(looksBoxy({ ...base, ...border("0px", "x"), boxShadow: "rgba(0,0,0,.1) 0px 2px 4px" }, "DIV"), true);
  assert.equal(looksBoxy({ ...base, ...border("0px", "x") }, "IMG"), true);
  assert.equal(cssAlpha("transparent"), 0);
  assert.equal(cssAlpha("rgb(1, 2, 3)"), 1);
  assert.equal(cssAlpha("rgba(1, 2, 3, 0.25)"), 0.25);
});

test("look table: pencil has no colour in any form, by day or by night; realistic is unchanged", () => {
  const forms = [
    [25, 27, 30],
    [168, 44, 49],
    [243, 168, 120],
    [59, 120, 71],
    [187, 207, 120],
    [221, 78, 97],
    [111, 80, 50],
    [102, 132, 81],
    [255, 250, 241],
    [164, 162, 181],
  ];
  for (const mode of ["morning", "noon", "afternoon", "evening"]) {
    const look = duhLook("pencil", mode);
    assert.equal(look.colour, false);
    assert.equal(look.chalk, mode === "evening");
    for (const rgb of [...forms, look.line, look.paper, look.smudgeColour]) {
      const [r, g, b] = look
        .rgba(rgb, 0.5)
        .match(/[\d.]+/g)
        .map(Number);
      assert.ok(r === g && g === b, `${rgb} became ${r},${g},${b}`);
    }
  }
  const real = duhLook("realistic", "noon");
  assert.equal(real.rgba([168, 44, 49]), "rgb(168,44,49)");
  // Looks without an entry fall back to the first.
  assert.equal(duhLook("future-look").id, Object.keys(DUH_LOOKS)[0]);
  assert.equal(duhLook(undefined).id, "realistic");
});

test("gait: steps vary in length and timing, seeded, and a planted foot still never slides", () => {
  const run = (seed) => {
    const g = createDuhGait({ seed });
    let x = 500;
    g.reset(x);
    const profile = walkProfile(300);
    let last = g.evidence().feet;
    const lands = [];
    const spots = [];
    for (let t = 0; t <= profile.duration + 1.5; t += 1 / 120) {
      const nx = 500 + 300 * profile.at(t);
      const vx = (nx - x) * 120;
      x = nx;
      const pose = g.update(1 / 120, x, vx);
      pose.feet.forEach((f, i) => {
        if (f.planted && last[i].planted) assert.equal(f.x, last[i].x, `planted foot ${i} slid at t=${t.toFixed(2)}`);
        if (f.planted && !last[i].planted) spots.push(f.x);
      });
      if (pose.landed) lands.push(t);
      last = pose.feet;
    }
    return { lands, spots };
  };
  const a = run(7);
  const b = run(7);
  const c = run(11);
  assert.deepEqual(a.lands, b.lands, "the same seed walks the same way");
  assert.notDeepEqual(a.lands, c.lands, "another seed walks differently");
  // Cruise steps (the middle of the walk, at full speed) differ from each other by a few percent.
  const gaps = a.lands.slice(1).map((t, i) => t - a.lands[i]);
  const mid = gaps.slice(Math.floor(gaps.length / 3), Math.ceil((gaps.length * 2) / 3));
  const spread = (Math.max(...mid) - Math.min(...mid)) / (mid.reduce((p, q) => p + q, 0) / mid.length);
  assert.ok(spread > 0.06 && spread < 0.4, `step-time spread ${spread.toFixed(3)} over ${mid.length} cruise steps`);
});

test("gait: standing still, a foot left ahead of its place steps back and the feet come to rest", () => {
  // Duh arrives with one foot on its place and the other a little ahead of it (here the body eases
  // back 2 px after the feet are planted, and the first corrective step puts the left foot home).
  // The foot that is off its place must be the one that steps, so the gait goes idle and Duh's
  // ordinary life (changing form, wandering) resumes. Before December 8 the choice measured how
  // far each foot was behind in a forced forward direction, so the foot ahead was never chosen and
  // the left foot marched in place for ever.
  const g = createDuhGait();
  g.reset(500);
  const body = 498;
  let pose = g.evidence();
  let landings = 0;
  for (let t = 0; t < 3; t += 1 / 60) {
    pose = g.update(1 / 60, body, 0);
    if (pose.landed) landings++;
  }
  assert.ok(pose.idle, `still stepping after 3 s: ${JSON.stringify(pose.feet.map((f) => f.x))}`);
  assert.ok(landings <= 3, `${landings} steps to stand still`);
  for (const f of pose.feet) assert.ok(Math.abs(f.x - (body + f.side * DUH_LIMB.hip[0])) < 1.5, `foot ${f.side} off its place at ${f.x}`);
});

test("all seven page looks have their own drawing, with paper and ink reversed at night", () => {
  const ids = ["realistic", "pencil", "cosmic", "field-guide", "paint", "thermal", "silkscreen"];
  assert.equal(new Set(ids.map((id) => duhLook(id).shading)).size, 7);
  for (const id of ids)
    for (const mode of ["noon", "evening"]) {
      const look = duhLook(id, mode);
      assert.equal(look.id, id);
      if (id === "realistic" || id === "pencil") continue;
      assert.equal(look.ink.length, 3);
      assert.equal(look.eye.length, 3);
    }
  const byDay = duhLook("silkscreen"),
    byNight = duhLook("silkscreen", "evening");
  assert.deepEqual(byDay.eye, byNight.ink);
  assert.equal(byDay.shadow, false);
  assert.equal(byNight.shadow, false);
});
