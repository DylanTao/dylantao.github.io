// Physical targets for the desk spill (spill.mjs). One desk pixel is about a millimetre at the mug's size,
// so a cubic pixel is about a microlitre.
import test from "node:test";
import assert from "node:assert/strict";
import { createSpill, FILM, insideSlip } from "../assets/js/home-desk/spill.mjs";
import { coffeeLevel } from "../assets/js/home-desk/mug-physics.mjs";

test("preparing for ice leaves every liquid and paper cell unchanged before and after the first melt", () => {
  const desk = { left: -60, right: 60, back: -36, front: 50, slips: [{ x: -42, z: 8, w: 72, d: 22, angle: 0.08 }] };
  const hot = createSpill(desk);
  const iced = createSpill({ ...desk, expectMelt: true });
  assert.equal(hot.water, null);
  const water = iced.water;
  assert.ok(water instanceof Float32Array && water.every((v) => v === 0));
  for (let tick = 0; tick < 72; tick++) {
    for (const film of [hot, iced]) {
      if (tick < 22) film.land(5, 24, 630, 52, 141);
      if (tick >= 35) film.land(1, 20, 8, 0, 0, 1);
    }
    assert.deepEqual(iced.step(1 / 60), hot.step(1 / 60));
    assert.equal(iced.water, water);
    for (const name of ["h", "damp", "ring", "stain"]) assert.deepEqual(iced[name], hot[name]);
    if (tick >= 35) assert.deepEqual(water, hot.water);
    else assert.ok(water.every((v) => v === 0));
  }
});

// A morning pour as the page makes it (see home-desk-mug.test.mjs): the stream lands front right of the mug.
function morningPour(seconds, { slips = [] } = {}) {
  const spill = createSpill({ left: -280, right: 170, back: -200, front: 150, cell: 2.8, edges: { front: true }, seed: 460 });
  spill.setDesk({ slips });
  const level = coffeeLevel(460),
    volume = level * FILM.mug,
    duration = 0.25 + level * 0.8,
    push = 46 + 34 * Math.min(1, level / duration),
    dt = 1 / 60,
    drops = [];
  for (let t = 0; t < seconds; t += dt) {
    if (t < duration)
      for (let d = 0; d < 2; d++) spill.land(23 + (t / duration) * 4, 62 + (t / duration) * 6, (volume * dt) / duration / 2, 0.27 * push, push);
    for (const drop of spill.step(dt)) drops.push({ ...drop, t });
  }
  return { spill, drops };
}

test("a puddle on the varnished desk settles about three millimetres deep", () => {
  const { spill } = morningPour(8);
  let depth = 0,
    cells = 0;
  for (let k = 0; k < spill.h.length; k++)
    if (!spill.paper[k] && spill.h[k] > 0.25) {
      depth += spill.h[k];
      cells++;
    }
  depth /= cells;
  // A coffee puddle's depth is set by its capillary length (about 2.5 to 2.7 mm): 2.5 to 3.5 mm.
  assert.ok(depth > 2.2 && depth < 3.6, `mean depth ${depth.toFixed(2)} px`);
  const m = spill.measure();
  assert.ok(Math.abs(m.liquid / m.wetArea - depth) < 1.2, `volume over area ${(m.liquid / m.wetArea).toFixed(2)}`);
});

test("a receding fringe cannot send the same coffee out twice", () => {
  // With no paper or open edge, every drop is either on the desk or in the air.
  for (const dt of [1 / 60, 1 / 30, 0.064]) {
    const spill = createSpill({ edges: {} });
    spill.land(0, 0, 3000);
    for (let frame = 1; frame <= 8; frame++) {
      spill.step(dt);
      const { poured, liquid, evaporated } = spill.measure();
      const error = liquid + evaporated - poured;
      // Allow one part per million for Float32 storage during the initial spread.
      assert.ok(Math.abs(error) <= 1e-6 * poured, `volume error ${error} after frame ${frame} at dt=${dt}`);
    }
  }
});

// A puddle standing on a large sheet of paper. The fronts are read from areas, as the radius of a disc of
// the same area beyond the puddle's own (fixed once it has landed), so no single row of fibres decides.
function onPaper(seconds) {
  const spill = createSpill({ left: -150, right: 150, back: -100, front: 100, cell: 2.8, edges: {}, seed: 7 });
  spill.setDesk({ slips: [{ x: -140, z: -90, w: 280, d: 180, angle: 0 }] });
  for (let n = 0; n < 64; n++) spill.land(-40 + (n % 8) * 4, -14 + Math.floor(n / 8) * 4, 400, 0, 0);
  const area = spill.cell[0] * spill.cell[1];
  const radius = (field, threshold) => Math.sqrt((field.filter((v) => v > threshold).length * area) / Math.PI);
  const fronts = [];
  let puddle = null;
  const dt = 1 / 30;
  for (let t = dt; t <= seconds[seconds.length - 1] + 1e-6; t += dt) {
    spill.step(dt);
    if (puddle === null && t > 1.5) puddle = radius(spill.h, 0.25);
    for (const s of seconds)
      if (Math.abs(t - s) < dt / 2)
        fronts.push({
          t: s,
          water: radius(spill.damp, 0.05 * FILM.paperHolds) - puddle,
          pigment: radius(spill.stain, 0.05 * FILM.colour * FILM.paperHolds) - puddle,
        });
  }
  return fronts;
}

test("moisture wicks into paper by the square root of time, the colour following behind it", () => {
  const fronts = onPaper([5, 10, 20, 30]);
  const rates = fronts.map((f) => f.water / Math.sqrt(f.t));
  const mean = rates.reduce((a, b) => a + b, 0) / rates.length;
  for (const [n, r] of rates.entries())
    assert.ok(Math.abs(r / mean - 1) < 0.2, `L/sqrt(t) at ${fronts[n].t} s: ${rates.map((v) => v.toFixed(2)).join(" ")}`);
  // A halo of a few millimetres after ten seconds (D of one to ten square millimetres a second).
  const ten = fronts.find((f) => f.t === 10).water;
  assert.ok(ten > 3 && ten < 10, `water front ${ten.toFixed(1)} px at 10 s`);
  for (const f of fronts.filter((f) => f.t >= 10)) {
    const ratio = f.pigment / f.water;
    assert.ok(ratio > 0.5 && ratio < 0.9, `pigment at ${ratio.toFixed(2)} of the water front at ${f.t} s`);
  }
});

test("drops fall off the lip at Tate's volume, 0.04 to 0.12 mL, slower and slower", () => {
  const { drops } = morningPour(34);
  const beads = drops.filter((d) => !d.satellite);
  assert.ok(beads.length >= 8, `${beads.length} drops`);
  for (const d of beads) assert.ok(d.volume >= 40 && d.volume <= 120, `drop of ${d.volume.toFixed(0)} cubic px`);
  const gaps = beads.slice(1).map((d, n) => d.t - beads[n].t);
  assert.ok(gaps[gaps.length - 1] > 2 * gaps[0], `intervals ${gaps.map((g) => g.toFixed(1)).join(" ")}`);
});

test("nothing is simulated on a dry desk", () => {
  const spill = createSpill({ left: -280, right: 170, back: -200, front: 150, cell: 2.8, edges: { front: true } });
  spill.setDesk({ slips: [{ x: -160, z: 30, w: 260, d: 80, angle: 0 }] });
  assert.equal(spill.mode, "asleep");
  const before = Float32Array.from(spill.h);
  // The fastest of ten rounds: a busy machine can only make a round slower.
  let fastest = Infinity;
  for (let round = 0; round < 10; round++) {
    const start = performance.now();
    for (let n = 0; n < 60; n++) assert.deepEqual(spill.step(1 / 60), []);
    fastest = Math.min(fastest, (performance.now() - start) / 60);
  }
  assert.ok(fastest < 0.02, "a dry step costs nothing");
  assert.deepEqual(Float32Array.from(spill.h), before);
  assert.equal(spill.measure().damp, 0);
});

test("the first drop sees the same paper and walls as a desk laid out after a resize", () => {
  const desk = {
    slips: [{ x: -65, z: -30, w: 94, d: 56, angle: 0.24 }],
    walls: [{ left: -54, right: 70, front: -5 }],
  };
  const options = { left: -90, right: 90, front: 60, back: -60, seed: 460 };
  const first = createSpill({ ...options, ...desk });
  const resized = createSpill(options);
  resized.setDesk(desk);
  assert.deepEqual(first.paper, resized.paper);
  assert.ok(first.isPaper(-18, -2));
  for (const s of [first, resized]) {
    s.land(9, -8, 2800, 135, 110);
    for (let i = 0; i < 60; i++) s.step(1 / 60);
  }
  for (const field of ["h", "damp", "ring", "stain"]) assert.deepEqual(first[field], resized[field]);
  assert.deepEqual(first.measure(), resized.measure());
  first.setDesk({});
  assert.ok(!first.paper.some(Boolean));
});

test("the entire paper mask agrees with point tests before coffee reaches the slips", () => {
  const s = createSpill({ left: -78, right: 86, back: -63, front: 52, cell: 2.65 });
  const [dx, dz] = s.cell;
  const wide = { x: -102, z: -34, w: 190, d: 28, angle: -0.012 };
  const narrow = { x: -7, z: 2, w: 95, d: 4, angle: Math.PI / 2 };
  const corner = { x: 50, z: 29, w: 48, d: 24, angle: -0.68 };
  for (const slips of [[wide, narrow, corner], [corner, { ...narrow, angle: 1.3 }], []]) {
    s.setDesk({ slips });
    for (let j = 0; j < s.nz; j++)
      for (let i = 0; i < s.nx; i++) {
        const x = s.bounds.left + (i + 0.5) * dx,
          z = s.bounds.back + (j + 0.5) * dz;
        assert.equal(
          Boolean(s.paper[j * s.nx + i]),
          slips.some((slip) => insideSlip(slip, x, z))
        );
      }
  }
});

test("a moved sleeve changes both new landings and the flow through previously prepared rows", () => {
  const options = { left: -120, right: 120, back: -64, front: 64, cell: 2, edges: {}, seed: 44 };
  const sleeve = { left: -15, right: 15, back: -28, front: 19 };
  const desk = { walls: [sleeve], slips: [{ x: -30, z: 12, w: 55, d: 33, angle: 0.4 }] };
  const moved = createSpill(options),
    fixed = createSpill({ ...options, ...desk });
  // Both side pools are far from the sleeve. Their shared bounds span the middle.
  for (const s of [moved, fixed]) {
    s.land(-87, -5, 650);
    s.land(87, 5, 650);
    s.step(1 / 60);
  }
  moved.setDesk(desk);
  for (const s of [moved, fixed]) {
    s.land(0, 0, 3200);
    assert.equal(s.at(0, 0), 0);
    assert.ok(s.at(0, 20) > 0);
    for (let i = 0; i < 60; i++) s.step(1 / 60);
  }
  for (const field of ["h", "damp", "stain", "ring"]) assert.deepEqual(moved[field], fixed[field]);
  moved.setDesk({});
  moved.land(0, 0, 600);
  assert.ok(moved.at(0, 0) > 0);
});

test("thicker drinks penetrate more slowly and no landing overfills a card", () => {
  function pour(viscosity) {
    const s = createSpill({ left: -100, right: 100, back: -100, front: 100, edges: {}, viscosity, slips: [{ x: -100, z: -100, w: 200, d: 200 }] });
    s.land(0, 0, 30000);
    for (let i = 0; i < 12; i++) s.step(1 / 60);
    const initial = s.measure().soaked;
    for (let i = 0; i < 20; i++) {
      const { poured, liquid, damp, evaporated, fallen } = s.measure();
      assert.ok(Math.abs(liquid + damp + evaporated + fallen - poured) < 0.1);
      assert.ok(Math.max(...s.damp) <= FILM.paperHolds + 1e-6);
      s.step(0.5);
    }
    return initial;
  }
  assert.ok(pour(1) > pour(2.1));
});

test("a sudden pour still takes time to form a neck before the drop breaks free", () => {
  const spill = createSpill({ left: -100, right: 100, back: -85, front: 67, seed: 460 });
  spill.land(spill.lows[1], 54, 6400, 0, 50);
  let previous = 0;
  let fell = false;
  for (let i = 0; i < 60; i++) {
    const drops = spill.step(1 / 60);
    if (drops.length) {
      assert.ok(previous > 0.9);
      assert.ok(i >= 23);
      assert.equal(spill.beads.length, 0);
      fell = true;
      break;
    }
    const [bead] = spill.beads;
    assert.ok(bead.ripe >= previous && bead.ripe - previous < 0.05);
    previous = bead.ripe;
  }
  assert.ok(fell);
});

test("a skipped display frame keeps the time each drop has already spent falling", () => {
  function release(seed, stride) {
    const spill = createSpill({ left: -100, right: 100, back: -85, front: 67, seed });
    spill.land(spill.lows[1], 54, 6400, 0, 50);
    for (let i = 0; i < 24; i++) assert.equal(spill.step(1 / 60).length, 0);
    const drops = [];
    for (let i = stride; i <= 3; i += stride) {
      for (const d of spill.step(stride / 60)) drops.push({ ...d, age: d.age + (3 - i) / 60 });
    }
    assert.ok(drops.length && drops[0].age > 2 / 60 && drops[0].age <= 3 / 60);
    const volume = drops.reduce((sum, d) => sum + d.volume, 0);
    assert.ok(Math.abs(volume - spill.measure().fallen) < 1e-6);
    return drops;
  }
  for (const seed of [460, 461]) {
    const regular = release(seed, 1),
      batched = release(seed, 3);
    assert.equal(batched.length, regular.length);
    regular.forEach(({ age, volume }, i) => {
      assert.ok(Math.abs(batched[i].age - age) < 1e-6);
      assert.equal(batched[i].volume, volume);
    });
  }
});

test("remeasuring the desk preserves the beads already hanging over its lip", () => {
  const spill = createSpill({ left: -100, right: 100, back: -85, front: 67, seed: 460 });
  spill.land(spill.lows[1], 54, 6400, 0, 50);
  for (let i = 0; i < 12; i++) spill.step(1 / 60);
  const before = spill.measure(),
    beads = spill.beads;
  assert.ok(beads.length > 0);
  spill.setDesk({ walls: [{ left: -100, right: 10, front: -41 }] });
  assert.deepEqual(spill.beads, beads);
  assert.equal(spill.measure().liquid, before.liquid);
  spill.setDesk({ walls: [{ left: -100, right: 100, front: 90, back: 53 }] });
  assert.ok(Math.abs(spill.measure().liquid - before.liquid) < 0.001);
});

test("meltwater wets paper and the lip without printing coffee under a mug", () => {
  const spill = createSpill({ left: -95, right: 95, back: -60, front: 60, cell: 2.8, edges: { front: true }, seed: 7 });
  spill.setDesk({ slips: [{ x: -90, z: -50, w: 180, d: 96, angle: 0 }] });
  assert.equal(spill.water, null);
  spill.land(0, 0, 2300, 0, 240, 1);
  spill.land(0, 58, 115, 0, 0, 1);
  for (let i = 0; i < 15; i++) spill.step(1 / 60);
  assert.ok(spill.stamp(0, 0, 7) > 0);
  for (let i = 0; i < 250; i++) spill.step(1 / 60);
  assert.ok(spill.measure().soaked > 0);
  for (const values of [spill.stain, spill.ring]) {
    const darkest = values.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    assert.ok(darkest < 1e-5, "pure water left pigment " + darkest);
  }
});
test("Duh lifts only nearby surface liquid and returns the same dilution", () => {
  const spill = createSpill({ edges: {} });
  assert.deepEqual(spill.liftFilm(0, 0, 10), { volume: 0, clear: 0 });
  spill.land(0, 0, 300);
  spill.land(0, 0, 100, 0, 0, 1);
  const coat = spill.liftFilm(0, 0, 4.8);
  assert.equal(coat.volume, 4.8);
  assert.ok(Math.abs(coat.clear - 1.2) < 1e-5);
  assert.ok(Math.abs(spill.measure().liquid + coat.volume - 400) < 0.001);
  spill.land(-12, 0, coat.volume, 0, 0, coat.clear / coat.volume);
  assert.equal(spill.measure().poured, 400);
  for (let i = 0; i < 120; i++) spill.step(1 / 60);
  const { liquid, evaporated } = spill.measure();
  assert.ok(Math.abs(liquid + evaporated - 400) < 0.001);
  const water = spill.water.reduce((a, b) => a + b, 0) * spill.cell[0] * spill.cell[1];
  assert.ok(Math.abs(water - liquid * 0.25) < 0.001);
});
test("water and coffee exchange places through moving film without negative concentrations", () => {
  const spill = createSpill({ left: -90, right: 90, back: -60, front: 60, edges: {}, seed: 22 });
  spill.land(-18, 0, 2400, 135, 0, 1);
  spill.land(18, 0, 2400, -135, 0);
  for (let i = 0; i < 180; i++) spill.step(1 / 60);
  assert.ok(spill.water.every((value, k) => value >= 0 && value <= spill.h[k] + 1e-6));
  assert.ok(spill.water.some((value, k) => value > 0.1 && value < spill.h[k] - 0.1));
  const water = spill.water.reduce((a, b) => a + b, 0) * spill.cell[0] * spill.cell[1];
  assert.ok(water <= 2400.01 && water >= 2400 - spill.measure().evaporated - 0.01);
});

test("a landing depresses the film and rolling transfers liquid in the direction of travel", () => {
  function sample(vx, impact) {
    const s = createSpill({ left: -80, right: 80, back: -80, front: 80, cell: 3, edges: {}, seed: 5 });
    assert.equal(s.disturb(0, 0, 18, vx, 0, impact), false);
    assert.equal(s.mode, "asleep");
    for (let i = 0; i < 60; i++) {
      s.land(0, 0, 240, 0, 0, 0.35);
      s.step(1 / 60);
    }
    for (let i = 0; i < 24; i++) s.step(1 / 60);
    const prior = s.measure();
    assert.equal(s.disturb(68, 68, 10, vx, 0, impact), false);
    assert.equal(s.disturb(0, 0, 18, vx, 0, impact), true);
    // Momentum acts on the following flow step. Contact cannot paint in a puddle.
    assert.deepEqual(s.measure(), prior);
    s.step(1 / 30);
    const { poured, liquid, evaporated } = s.measure();
    assert.ok(Math.abs(poured - liquid - evaporated) < 0.01);
    assert.ok(s.water.every((value, k) => value >= 0 && value <= s.h[k] + 1e-6));
    const right = s.h.reduce((sum, h, k) => sum + (k % s.nx >= s.nx / 2 ? h * s.cell[0] * s.cell[1] : 0), 0);
    return { centre: s.at(0, 0), right };
  }
  const still = sample(0, 0);
  assert.ok(sample(0, 450).centre < still.centre - 0.7);
  assert.ok(sample(280, 0).right > still.right + 45);
  assert.ok(sample(-280, 0).right < still.right - 45);
});

test("stationary contact keeps a resting film asleep until Duh moves", () => {
  const s = createSpill();
  s.land(0, 0, 60, 0, 0, 1);
  assert.equal(s.mode, "drying");
  assert.equal(s.disturb(0, 0, 18, NaN, 0), false);
  assert.equal(s.disturb(0, 0, 18, 0, 0), true);
  assert.equal(s.mode, "drying");
  assert.equal(s.disturb(0, 0, 18, 200, 0), true);
  assert.equal(s.mode, "flowing");
});

test("airborne preparation preserves the seeded desk through early contact and a change of paper", () => {
  const desk = { left: -86, right: 72, back: -45, front: 62, cell: 2.8, seed: 453 };
  const drop = { x: 5, y: 70, z: -21, vx: -10, vy: -24, vz: 190 };
  // Cover every partial preparation, a fully primed solver and spare
  // airborne frames after all three cold functions have run.
  const films = Array.from({ length: 15 }, (_, steps) => {
    const film = createSpill(desk);
    // The original seed placed two outlets here. A reserved octave must
    // advance the stream exactly as far as drawing its entire lattice.
    assert.deepEqual(film.lows, [-19.098517207428813, 15.642975292634219]);
    for (let i = 0; i < steps; i++) film.prepare(drop, 4300);
    assert.ok(film.empty);
    film.setDesk({ slips: [{ x: -27, z: 3, w: 54, d: 31, angle: 0.15 }] });
    // A moving hand can send the next drop anywhere, even off the table.
    if (steps === 7) film.prepare(drop, 4300);
    if (steps === 8) film.prepare({ ...drop, vx: 2400 }, 4300);
    assert.ok(film.empty);
    return film;
  });
  for (let i = 0; i < 60; i++) {
    let expected;
    for (const film of films) {
      if (i < 16) film.land(4, 10, 780, -10, 190);
      const drops = film.step(1 / 60);
      if (!expected) expected = drops;
      else {
        assert.deepEqual(drops, expected);
        assert.deepEqual(film.beads, films[0].beads);
        for (const field of ["h", "damp", "stain", "ring", "paper"]) assert.deepEqual(film[field], films[0][field]);
      }
    }
  }
  assert.ok(films[0].measure().stainedArea > 0);
  assert.ok(films[0].measure().fallen > 0);
});
