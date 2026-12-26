// Physical targets for the desk spill (spill.mjs). One desk pixel is about a millimetre at the mug's size,
// so a cubic pixel is about a microlitre.
import test from "node:test";
import assert from "node:assert/strict";
import { createSpill, FILM } from "../assets/js/home-desk/spill.mjs";
import { coffeeLevel } from "../assets/js/home-desk/mug-physics.mjs";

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
  const start = performance.now();
  for (let n = 0; n < 600; n++) assert.deepEqual(spill.step(1 / 60), []);
  assert.ok((performance.now() - start) / 600 < 0.02, "a dry step costs nothing");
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
