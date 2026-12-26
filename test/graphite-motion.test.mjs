import test from "node:test";
import assert from "node:assert/strict";
import { GRAVITY } from "../assets/js/home-scene/cloth-solver.mjs";
import { createCurtainCloth, createFacadeCurtains, facadeCurtainPanels } from "../assets/js/home-scene/curtain-cloth.mjs";
import { createSteamDensity } from "../assets/js/home-scene/steam-density.mjs";

const step = 1 / 30;

function wave(weight) {
  const panel = facadeCurtainPanels()[0];
  panel.openFraction = 0.3;
  const wind = (x, y, z, t, out) => {
    out[0] = 0.12;
    out[1] = 0.04;
    out[2] = t > 0.7 && t < 1.7 ? 2.5 : 0;
    return out;
  };
  const cloth = createCurtainCloth({ panels: [panel], wind });
  const { positions } = cloth.panels[0];
  const rest = positions.slice();
  let peak = 0,
    frame = 0,
    stretch = 0;
  for (let i = 1; i <= 120; i++) {
    cloth.update(step, i * step, weight);
    stretch = Math.max(stretch, cloth.evidence().maxConstraintError);
    let hem = 0;
    for (let j = positions.length - 1; j > positions.length - cloth.panels[0].columns * 3; j -= 3) hem += Math.abs(positions[j] - rest[j]);
    if (hem > peak) {
      peak = hem;
      frame = i;
    }
  }
  return { peak, frame, stretch, cloth };
}

test("Graphite linen lingers after the gust, with the same reach and no extra steps", () => {
  const plain = wave(1),
    chalk = wave(0.65);
  assert.ok(chalk.frame >= plain.frame + 2);
  assert.ok(Math.abs(chalk.peak / plain.peak - 1) < 0.05);
  assert.ok(chalk.stretch <= plain.stretch);
  assert.equal(chalk.cloth.evidence().steps, plain.cloth.evidence().steps);
  const cloth = chalk.cloth;
  assert.equal(cloth.island(0).gravity, 0.65 * GRAVITY);
  cloth.update(step);
  assert.ok(cloth.island(0).gravity > 0.65 * GRAVITY && cloth.island(0).gravity < GRAVITY);
  for (let i = 0; i < 15; i++) cloth.update(step);
  assert.equal(cloth.island(0).gravity, GRAVITY);
  cloth.setReducedMotion(true);
  const held = cloth.panels[0].positions.slice();
  cloth.update(step, 6, 0.65);
  assert.deepEqual(cloth.panels[0].positions, held);
});

test("Graphite keeps the doorway draft within the same stretch budget", () => {
  const sim = createFacadeCurtains({ seed: 5 });
  sim.draft.setDoorOpen("kitchen", 1);
  sim.draft.setDoorOpen("lounge", 1);
  sim.cloth.setOpenFraction("kitchen-south", 0.5, { immediate: true });
  for (let i = 1; i <= 300; i++) {
    sim.cloth.update(step, i * step, 0.65);
    assert.ok(sim.cloth.evidence().maxConstraintError < 0.08);
  }
});

test("Graphite steam stays lower at the same source rate and clock, and still pauses", () => {
  function bath(rise) {
    const field = createSteamDensity({
      bounds: { min: [-1, 0, -1], max: [1, 2, 1] },
      grid: [16, 16, 16],
      center: [0, 0],
      wind: { mean: [0, 0, 0], rate: 1, gust: 0 },
    });
    for (let i = 1; i <= 210; i++) field.advance(step, { rise, fieldTime: i * step });
    const before = field.evidence();
    field.advance(step, { rise, reduced: true });
    assert.deepEqual(field.evidence(), before);
    return before;
  }
  const ordinary = bath(1),
    drawing = bath(0.65);
  assert.equal(drawing.ticks, ordinary.ticks);
  assert.equal(drawing.sourceTicks, ordinary.sourceTicks);
  assert.ok(drawing.centroid[1] > 0 && drawing.centroid[1] < 0.9 * ordinary.centroid[1]);
  assert.ok(drawing.finite);
});
