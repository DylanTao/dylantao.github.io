import test from "node:test";
import assert from "node:assert/strict";
import {
  CUP,
  FORM,
  coffeeLevel,
  createCoffee,
  follow,
  liquidFrame,
  retained,
  sloshFrequency,
  stepCoffee,
  surfaceCentre,
  surfaceDistance,
  volumeBelow,
  wallRadius,
} from "../assets/js/home-desk/mug-physics.mjs";
import { FILM, createSpill } from "../assets/js/home-desk/spill.mjs";
import { DRINKS } from "../assets/js/home-desk/drinks.mjs";
import { createIce } from "../assets/js/home-desk/ice.mjs";
import { carryPose, HELD, mugElevation, SHAPE, stepPour } from "../assets/js/home-desk/mug.mjs";

test("a cube or pearl leaving late in a frame starts falling only on its release tick", () => {
  function run(batch) {
    const ice = createIce();
    const desk = { bounds: { left: -180, right: 180, back: -145, front: 140 }, walls: [], at: () => 0, isPaper: () => false };
    let tick = 0;
    const history = [];
    function pour() {
      tick++;
      if (tick === 2 || tick === 4) ice.release({ x: tick * 16, y: 110, z: 0, vy: -20, size: 10, pearl: tick === 2 });
    }
    for (let i = 0; i < 80; i += batch) {
      stepPour(batch, pour, (dt) => ice.step(dt, desk));
      if (tick % 4 === 0) history.push(ice.pieces.map(({ y, vy, grounded }) => [y, vy, grounded]));
    }
    return history;
  }
  const reference = run(1);
  assert.ok(reference[0][0][0] < reference[0][1][0]);
  assert.ok(reference.at(-1).every((piece) => piece[2]));
  assert.deepEqual(run(2), reference);
  assert.deepEqual(run(4), reference);
});

test("a fractional frame accrues no extra flight and a visiting Duh owns piece motion", () => {
  let ticks = 0;
  const hand = () => ticks++;
  stepPour(0, hand, () => assert.fail("no elapsed tick"));
  assert.equal(ticks, 0);
  stepPour(4, hand, null);
  assert.equal(ticks, 4);
});

test("the shark looks out over the desk and the handle fits through a full lift", () => {
  for (const [radius, height, origin] of [
    [54, 480, 0.45],
    [54, 420, 0.42],
    [46, 420, 0.42],
    [42, 420, 0.42],
  ]) {
    for (const desk of [0.8, 1.05, 1.25]) {
      const room = height * origin;
      const rest = mugElevation(desk, radius, 0, room);
      assert.ok(rest <= (59 * Math.PI) / 180, "the face is visible even on a nearly flat desk");
      let last = rest;
      for (let lift = 0; lift <= 150; lift++) {
        const angle = mugElevation(desk, radius, lift, room);
        assert.ok(angle >= last && angle - last < 0.01, "the camera follows without a jump");
        const top = ((Math.cos(angle) * (SHAPE.centre * radius + lift) + 1.8 * radius) * Math.sin(desk)) / Math.sin(angle);
        assert.ok(top <= room - 3.99, "the turning handle clears the canvas");
        last = angle;
      }
    }
  }
});

test("the mug is poured in the morning, topped up after lunch and empty at night", () => {
  assert.equal(coffeeLevel(3 * 60), 0);
  assert.ok(Math.abs(coffeeLevel(7 * 60 + 30) - 0.9) < 1e-9, "just poured at 7:30");
  assert.ok(coffeeLevel(11 * 60) < coffeeLevel(8 * 60), "drunk through the morning");
  assert.ok(coffeeLevel(14 * 60 + 5) > coffeeLevel(13 * 60), "a second cup after lunch");
  assert.ok(coffeeLevel(19 * 60) < 0.2 && coffeeLevel(19 * 60) > 0, "dregs in the evening");
  assert.equal(coffeeLevel(23 * 60), 0);
  assert.equal(coffeeLevel(24 * 60 + 450), coffeeLevel(450), "wraps around midnight");
  for (let m = 0; m < 1440; m += 7) assert.ok(coffeeLevel(m) >= 0 && coffeeLevel(m) <= 0.9);
});

test("the mug is Sirui's barrel: widest at mid-height, closing in to the lip and the foot", () => {
  // The silhouette measured from his photo: radius (of the widest) by height from the rim (0) to the base (1).
  const measured = [
    [0.1, 0.796],
    [0.2, 0.895],
    [0.3, 0.956],
    [0.4, 0.989],
    [0.5, 1],
    [0.6, 0.987],
    [0.7, 0.954],
    [0.8, 0.895],
    [0.9, 0.777],
    [0.95, 0.677],
  ];
  const top = FORM.lip.y + FORM.lip.thick;
  assert.ok(Math.abs(top / 2 - 0.9) < 0.01, `height ${top / 2} of the widest diameter`);
  const outer = new Map(FORM.outer.map(([y, r]) => [Math.round((y / top) * 1000), r]));
  for (const [h, r] of measured) assert.equal(outer.get(Math.round((1 - h) * 1000)), r, `outline at ${h} from the rim`);
  // A thick rolled lip, about four percent of the diameter, around an opening narrower than the belly.
  assert.ok(FORM.lip.thick * 2 >= 0.07 && FORM.lip.thick * 2 <= 0.1);
  assert.ok(CUP.radius < CUP.belly * 0.8, "the lip closes in over the belly");
  // The inside follows the outside a wall's thickness in, never through it.
  for (const [y, r] of FORM.inner.filter(([y]) => y >= 0.36 && y <= 1.62)) {
    const below = FORM.outer.filter(([yo]) => yo <= y).pop(),
      above = FORM.outer.find(([yo]) => yo >= y),
      outside = below[1] + ((above[1] - below[1]) * (y - below[0])) / (above[0] - below[0] || 1);
    assert.ok(outside - r > 0.04 && outside - r < 0.12, `wall at ${y}: ${outside - r}`);
  }
  // About a pint: a big mug.
  let litres = 0;
  for (let i = 0; i < 200; i++) litres += Math.PI * wallRadius(((i + 0.5) * CUP.depth) / 200) ** 2 * (CUP.depth / 200) * 1000;
  assert.ok(litres > 0.38 && litres < 0.52, `${litres} l`);
});

test("a tilted mug holds less: everything upright, and nothing on its side", () => {
  assert.ok(Math.abs(retained(0) - 1) < 1e-3);
  assert.equal(retained(Math.PI / 2), 0);
  assert.equal(retained(2), 0);
  let previous = 1.01;
  for (let a = 0; a < Math.PI / 2; a += 0.05) {
    const v = retained(a);
    assert.ok(v <= previous + 1e-9, "never holds more as it tips");
    previous = v;
  }
  assert.ok(Math.abs(retained(0.4) - retained(-0.4)) < 1e-12);
  // The barrel holds most of its coffee low and wide, so a full mug loses little at first and a
  // half-full one can be tipped a long way: half is still in at about 50 degrees.
  assert.ok(retained(0.2) > 0.9, `${retained(0.2)}`);
  assert.ok(retained(0.85) > 0.45 && retained(0.85) < 0.6, `${retained(0.85)}`);
});

test("the surface keeps the volume it is given, level or tilted", () => {
  for (const volume of [0.1, 0.45, 0.8]) {
    for (const tilt of [0, 0.5, 1.1]) {
      const centre = surfaceCentre(volume, tilt);
      assert.ok(Math.abs(volumeBelow(centre, Math.tan(tilt)) - volume) < 2e-3, `${volume} at ${tilt}`);
    }
    // In a barrel the level rises fastest where it is narrow (low and high) and slowest at the belly.
    assert.ok(surfaceCentre(volume, 0) > 0 && surfaceCentre(volume, 0) < CUP.depth);
  }
  const rise = (v) => surfaceCentre(v + 0.05, 0) - surfaceCentre(v, 0);
  assert.ok(rise(0.45) < rise(0.9) && rise(0.45) < rise(0.0), "the belly fills slowest");
});

test("coffee sloshes near three hertz when full and slower when shallow", () => {
  const full = sloshFrequency(0.9) / (2 * Math.PI),
    shallow = sloshFrequency(0.08) / (2 * Math.PI);
  assert.ok(full > 2.8 && full < 3.6, `${full} Hz`);
  assert.ok(shallow < full * 0.75, `${shallow} Hz`);
});

test("a level mug at rest spills nothing; a shove sloshes and settles", () => {
  const coffee = createCoffee(0.6);
  for (let i = 0; i < 120; i++) assert.equal(stepCoffee(coffee, { dt: 1 / 120 }).poured, null);
  assert.equal(coffee.volume, 0.6);
  // A quarter second of a 2 m/s^2 push to the right leans the surface, then it rings down.
  for (let i = 0; i < 30; i++) stepCoffee(coffee, { accel: [2, 0], dt: 1 / 120 });
  assert.ok(Math.abs(coffee.lean[0]) > 0.05, `lean ${coffee.lean[0]}`);
  for (let i = 0; i < 120 * 6; i++) stepCoffee(coffee, { dt: 1 / 120 });
  assert.ok(Math.abs(coffee.lean[0]) < 0.004 && Math.abs(coffee.rate[0]) < 0.02, "settled after six seconds");
  assert.ok(Math.abs(coffee.volume - 0.6) < 1e-9, "nothing lost to a gentle shove");
});

test("tipping the mug pours coffee toward the low lip, more of it the fuller the mug", () => {
  const tip = (fill, angle) => {
    const coffee = createCoffee(fill);
    const axis = [0, Math.cos(angle), -Math.sin(angle)]; // the top tips away from the viewer
    let direction = null;
    for (let i = 0; i < 240; i++) {
      const { poured } = stepCoffee(coffee, { axis, dt: 1 / 120 });
      if (poured) direction = poured.direction;
    }
    return { coffee, direction };
  };
  const morning = tip(0.9, 0.9),
    evening = tip(0.07, 0.9);
  assert.ok(morning.coffee.spilled > 0.4, `a full mug loses ${morning.coffee.spilled}`);
  assert.ok(evening.coffee.spilled < 0.01, `the dregs stay in: ${evening.coffee.spilled}`);
  assert.ok(morning.direction[1] < -0.9, "it pours over the far lip");
  assert.ok(Math.abs(morning.coffee.volume + morning.coffee.spilled - 0.9) < 1e-9, "volume is conserved");
  assert.ok(Math.abs(morning.coffee.volume - retained(0.9)) < 0.02, "what is left is what the tilt can hold");
  // Turned past horizontal, it empties.
  const over = tip(0.5, 2.0);
  assert.ok(over.coffee.volume < 1e-3);
});

test("carrying is upright until the hand rises to pour", () => {
  assert.equal(carryPose(0).tip, 0);
  assert.ok(carryPose(0).lift > 0);
  assert.equal(carryPose(-12).tip, 0);
  assert.equal(carryPose(50).tip, 0);
  assert.deepEqual(carryPose(-100), { lift: HELD.lift, tip: HELD.tip });
  let previous = 0;
  for (let rise = 0; rise <= 90; rise++) {
    const { tip } = carryPose(-rise);
    assert.ok(tip >= previous && tip - previous < 0.055);
    previous = tip;
  }
});

test("the pouring point is on the rim and downhill along the wave, even when the mug rolls", () => {
  const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);
  for (const angle of [0.4, 1.35, Math.PI / 2, 1.91]) {
    const axis = [0.6 * Math.sin(angle), Math.cos(angle), 0.8 * Math.sin(angle)];
    const coffee = createCoffee(1);
    coffee.lean = [-0.25, 0.31];
    const { poured, tilt } = stepCoffee(coffee, { axis, dt: 1 / 120 });
    const { normal } = liquidFrame(axis, coffee.lean);
    assert.ok(poured);
    assert.ok(Math.abs(Math.cos(tilt) - dot(axis, normal)) < 1e-10);
    assert.ok(Math.abs(Math.hypot(...poured.rim) - 1) < 1e-10);
    assert.ok(Math.abs(dot(axis, poured.rim)) < 1e-10);
    assert.ok(Math.abs(dot(normal, poured.rim) + Math.sin(tilt)) < 1e-10);
    assert.ok(Math.abs(Math.hypot(...poured.direction) - 1) < 1e-10);
  }
});

test("the surface stays finite through a horizontal pour and its artwork never flips", () => {
  for (const fill of [0.06, 0.42, 0.88]) {
    let previous = surfaceDistance(fill, 0);
    for (let i = 1; i <= 180; i++) {
      const tilt = (i * Math.PI) / 180;
      const distance = surfaceDistance(fill, tilt);
      assert.ok(Math.abs(distance - previous) < 0.003);
      if (i < 89) assert.ok(Math.abs(volumeBelow(distance / Math.cos(tilt), Math.tan(tilt)) - fill) < 0.002);
      previous = distance;
    }
    assert.ok(Math.abs(previous + surfaceDistance(1 - fill, 0)) < 0.00001);
  }
  for (let i = -40; i <= 40; i++) {
    const { normal, tangent } = liquidFrame([0, 1, 0], [i * 0.01, -i * 0.005]);
    assert.ok(tangent[0] > 0.9);
    assert.ok(Math.abs(Math.hypot(...tangent) - 1) < 1e-10);
    assert.ok(Math.abs(tangent.reduce((sum, x, k) => sum + x * normal[k], 0)) < 1e-10);
  }
});

test("a shake lags the hand, spills from a full cup and damps faster with milk", () => {
  function shake(hz, viscosity, heading = 0) {
    const coffee = createCoffee(0.88);
    for (let i = 0; i < hz * 1.5; i++) {
      const pulse = i < hz ? 8 * Math.sin((2 * Math.PI * 2.5 * i) / hz) : 0;
      stepCoffee(coffee, { accel: [pulse * Math.cos(heading), pulse * Math.sin(heading)], dt: 1 / hz, viscosity });
    }
    assert.ok(coffee.spilled > 0.04 && coffee.spilled < 0.4);
    assert.ok(Math.abs(coffee.spilled + coffee.volume - 0.88) < 1e-9);
    return coffee;
  }
  const start = createCoffee(0.88);
  stepCoffee(start, { accel: [8, 0], dt: 1 / 120 });
  assert.ok(start.lean[0] < 0 && start.lean[0] > -0.012);
  const black = shake(120, 1),
    milk = shake(120, 2.1);
  assert.ok(Math.abs(milk.lean[0]) < Math.abs(black.lean[0]));
  assert.ok(Math.abs(milk.rate[0]) < Math.abs(black.rate[0]));
  for (const hz of [30, 60, 144]) assert.ok(Math.abs(black.spilled - shake(hz, 1).spilled) < 0.006);
  const diagonal = shake(120, 1, Math.PI / 4);
  assert.ok(Math.abs(black.spilled - diagonal.spilled) < 1e-9);
  assert.ok(Math.abs(black.lean[0] - Math.hypot(...diagonal.lean)) < 1e-9);
});

test("lifting changes the response to a sideways shove without inventing a wave at rest", () => {
  const lifted = createCoffee(0.6),
    falling = createCoffee(0.6),
    still = createCoffee(0.9);
  for (let i = 0; i < 12; i++) {
    stepCoffee(still, { vertical: i < 6 ? 9 : -9, dt: 1 / 120 });
    stepCoffee(lifted, { accel: [3, 0], vertical: 6, dt: 1 / 120 });
    stepCoffee(falling, { accel: [3, 0], vertical: -6, dt: 1 / 120 });
  }
  assert.equal(still.spilled, 0);
  assert.deepEqual(still.lean, [0, 0]);
  assert.ok(falling.lean[0] < lifted.lean[0] && lifted.lean[0] < 0);
});

test("a spring follows its target without overshooting when critically damped", () => {
  const s = { value: 0, velocity: 0 };
  let peak = 0;
  for (let i = 0; i < 240; i++) {
    follow(s, 1, 180, 1 / 120);
    peak = Math.max(peak, s.value);
  }
  assert.ok(Math.abs(s.value - 1) < 1e-3, `arrives: ${s.value}`);
  assert.ok(peak < 1.01, `no overshoot: ${peak}`);
});

// A pour as the page makes it: the mug tipped toward the visitor, the stream landing about 65 px in front of it and a little to its right,
// thrown harder the faster it pours (as pour() throws it), the desk's
// front edge 150 px away.
function pourAt(minute, { slips = [], seconds = 12 } = {}) {
  const spill = createSpill({ left: -280, right: 170, back: -200, front: 150, cell: 2.8, edges: { front: true } });
  spill.setDesk({ slips });
  const volume = coffeeLevel(minute) * FILM.mug,
    duration = 0.25 + coffeeLevel(minute) * 0.8,
    push = 46 + 34 * Math.min(1, coffeeLevel(minute) / duration),
    dt = 1 / 60;
  let drops = 0;
  for (let t = 0; t < seconds; t += dt) {
    if (t < duration)
      for (let d = 0; d < 2; d++) spill.land(23 + (t / duration) * 4, 62 + (t / duration) * 6, (volume * dt) / duration / 2, 0.27 * push, push);
    drops += spill.step(dt).length;
  }
  return { spill, drops };
}

const balance = (m) => m.poured - m.liquid - m.damp - m.fallen - m.evaporated;

test("spilled coffee is all accounted for: on the desk, in the paper, fallen off or dried away", () => {
  const slip = { x: -200, z: 40, w: 300, d: 70, angle: 0.01 };
  for (const minute of [460, 930, 1140]) {
    const { spill } = pourAt(minute, { slips: [slip], seconds: 4 });
    let m = spill.measure();
    // Within one frame of pouring.
    assert.ok(
      Math.abs(m.poured - coffeeLevel(minute) * FILM.mug) < (coffeeLevel(minute) * FILM.mug) / 60 / (0.25 + coffeeLevel(minute) * 0.8) + 1,
      "everything poured landed"
    );
    assert.ok(Math.abs(balance(m)) < m.poured * 1e-3, `wet: ${balance(m)} of ${m.poured}`);
    spill.dryOut(900);
    m = spill.measure();
    assert.ok(Math.abs(balance(m)) < m.poured * 1e-3, `dried: ${balance(m)} of ${m.poured}`);
    assert.ok(m.liquid < 1 && m.damp < 1, "nothing left wet once dried");
  }
});

test("a morning pour always runs over the lip within three seconds and drips in a few heavy beads; evening dregs never reach it", () => {
  // The same pour twice gives the same spill: the randomness comes from the pour's seed, not luck.
  const runs = [0, 1].map(() => {
    const spill = createSpill({ left: -280, right: 170, back: -200, front: 150, cell: 2.8, edges: { front: true }, seed: 460 });
    const volume = coffeeLevel(460) * FILM.mug,
      duration = 0.25 + coffeeLevel(460) * 0.8,
      push = 46 + 34 * Math.min(1, coffeeLevel(460) / duration),
      dt = 1 / 60,
      drops = [];
    for (let t = 0; t < 34; t += dt) {
      if (t < duration)
        for (let d = 0; d < 2; d++) spill.land(23 + (t / duration) * 4, 62 + (t / duration) * 6, (volume * dt) / duration / 2, 0.27 * push, push);
      for (const drop of spill.step(dt)) drops.push({ ...drop, t });
    }
    return drops;
  });
  assert.deepEqual(runs[0], runs[1]);
  const beads = runs[0].filter((d) => !d.satellite);
  assert.equal(beads.length, 14, "no more than 14 drops from one pour, and a full morning cup reaches that");
  assert.ok(beads[0].t < 3, `first bead at ${beads[0].t}`);
  // About half a second apart at first, seconds apart by the end.
  assert.ok(beads[1].t - beads[0].t < 1 && beads[13].t - beads[12].t > 2, beads.map((d) => d.t.toFixed(1)).join(" "));
  assert.ok(new Set(beads.map((d) => d.x)).size <= 3, "from at most three points on the lip");
  for (const d of beads) {
    const across = 2 * Math.cbrt((3 * d.volume) / (4 * Math.PI));
    assert.ok(across > 4 && across < 7.5, `bead ${across.toFixed(1)} px across`);
  }
  assert.ok(runs[0].filter((d) => d.satellite).length <= beads.length, "at most one satellite each");
  const evening = pourAt(1140);
  assert.equal(evening.drops, 0);
  assert.equal(evening.spill.measure().fallen, 0);
});

test("paper soaks coffee in and keeps the stain; the varnished desk does not", () => {
  const slip = { x: -160, z: 30, w: 260, d: 80, angle: 0 };
  const onPaper = pourAt(930, { slips: [slip], seconds: 3 }).spill;
  const onDesk = pourAt(930, { seconds: 3 }).spill;
  assert.ok(onPaper.measure().soaked > 0.05 * onPaper.measure().poured, "paper drinks it (about its own thickness)");
  assert.equal(onDesk.measure().soaked, 0, "the desk drinks nothing");
  onPaper.dryOut(900);
  onDesk.dryOut(900);
  assert.ok(onPaper.measure().stainedArea > 2000, `stain ${onPaper.measure().stainedArea}`);
  assert.ok(
    onDesk.stain.every((v) => v === 0),
    "no stain on the bare desk"
  );
  assert.ok(
    onDesk.ring.every((v) => v === 0),
    "the desk's ring fades once dry"
  );
  assert.ok(
    onPaper.ring.some((v) => v > 0),
    "the ring on paper stays"
  );
});

test("the spill goes to sleep once dry and costs nothing after", () => {
  const { spill } = pourAt(1140, { seconds: 2 });
  assert.notEqual(spill.mode, "asleep");
  spill.dryOut(900);
  assert.equal(spill.mode, "asleep");
  const before = Float32Array.from(spill.stain);
  assert.deepEqual(spill.step(1 / 60), []);
  assert.deepEqual(Float32Array.from(spill.stain), before);
  // Fresh coffee wakes it.
  spill.land(0, 60, 500, 0, 0);
  assert.equal(spill.mode, "flowing");
});

test("the rate over the lip agrees across frame rates, including the slow tail", () => {
  function pour(hz, seconds, recipe) {
    const cup = createCoffee(0.9);
    for (let i = 0; i < Math.round(hz * seconds); i++) stepCoffee(cup, { axis: [1, 0, 0], dt: 1 / hz, viscosity: recipe.viscosity });
    assert.ok(Math.abs(cup.volume + cup.spilled - 0.9) < 1e-9);
    return cup.volume;
  }
  for (const drink of Object.values(DRINKS))
    for (const t of [0.2, 0.6, 0.8, 1]) {
      assert.ok(Math.abs(pour(30, t, drink) - pour(120, t, drink)) < 1e-6);
      assert.ok(Math.abs(pour(60, t, drink) - pour(120, t, drink)) < 1e-6);
    }
  assert.ok(pour(60, 0.2, DRINKS.matcha) > pour(60, 0.2, DRINKS.americano));
});
test("coffee remains liquid through the gap between two damp cards", () => {
  const spill = createSpill({
    left: -165,
    right: 155,
    back: -157,
    front: 115,
    cell: 2.8,
    seed: 460,
    slips: [
      { x: -127, z: -80, w: 255, d: 76, angle: -0.012 },
      { x: -127, z: 4, w: 255, d: 76, angle: 0.009 },
    ],
  });
  const c = createCoffee(coffeeLevel(460));
  for (let i = 0; i < 400; i++) {
    const { poured } = stepCoffee(c, { axis: [-0.15, -0.5, 0.85], dt: 1 / 120 });
    if (!poured) break;
    spill.land(0, 23, poured.volume * FILM.mug, -3, 21);
    if (i % 2) spill.step(1 / 60);
  }
  spill.relax(2.4);
  let depth = 0;
  for (let x = -25; x <= 25; x += 2.8) {
    assert.equal(spill.isPaper(x, 0), false);
    assert.ok(spill.at(x, 0) > 0.25);
    depth += spill.at(x, 0) - (spill.at(x, -9) + spill.at(x, 9)) / 2;
  }
  assert.ok(depth > 0);
  assert.ok(spill.measure().stainedArea > 100);
});
