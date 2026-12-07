import test from "node:test";
import assert from "node:assert/strict";
import { CUP, coffeeLevel, createCoffee, follow, retained, sloshFrequency, stepCoffee, surfaceCentre } from "../assets/js/home-desk/mug-physics.mjs";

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

test("a tilted mug holds less: everything upright, half when the surface reaches the far floor, nothing on its side", () => {
  assert.ok(Math.abs(retained(0) - 1) < 1e-3);
  // The surface through the lip and the opposite corner of the floor cuts the cylinder in half.
  const diagonal = Math.atan(CUP.depth / (2 * CUP.radius));
  assert.ok(Math.abs(retained(diagonal) - 0.5) < 0.01, `${retained(diagonal)}`);
  assert.equal(retained(Math.PI / 2), 0);
  assert.equal(retained(2), 0);
  let previous = 1.01;
  for (let a = 0; a < Math.PI / 2; a += 0.05) {
    const v = retained(a);
    assert.ok(v <= previous + 1e-9, "never holds more as it tips");
    previous = v;
  }
  assert.ok(Math.abs(retained(0.4) - retained(-0.4)) < 1e-12);
});

test("the surface keeps the volume it is given, level or tilted", () => {
  for (const volume of [0.1, 0.45, 0.8]) {
    const level = surfaceCentre(volume, 0);
    assert.ok(Math.abs(level - volume * CUP.depth) < 2e-4, `level surface at ${level}`);
    const tilted = surfaceCentre(volume, 0.5);
    // Tilting a part-full mug moves the surface's centre only when the plane meets the floor or rim.
    assert.ok(tilted > 0 && tilted < CUP.depth + CUP.radius);
  }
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
