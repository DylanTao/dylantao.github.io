import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  SCREEN_LOOKS,
  drawTrainingScreen,
  screenLook,
  trainingDashboardModel,
  trainingScreenLines,
  trainingWeight,
} from "../assets/js/home-scene/gym-dashboard.mjs";

const training = JSON.parse(readFileSync(new URL("../assets/models/home/manifest.json", import.meta.url))).training;

function recorder() {
  const calls = [];
  const g = new Proxy(
    { canvas: { width: 2048, height: 1392 }, fillStyle: "", font: "" },
    {
      get(target, key) {
        if (key in target) return target[key];
        return (...args) => calls.push([key, ...args, target.fillStyle, target.font]);
      },
      set(target, key, value) {
        target[key] = value;
        return true;
      },
    }
  );
  return { g, calls };
}

test("both faces show only the recorded state, read from the manifest without changing it", () => {
  const original = JSON.stringify(training),
    model = trainingDashboardModel(training);
  assert.equal(model.program, training.program);
  assert.equal(model.recordedDate, "Oct 15, 2026");
  assert.deepEqual(
    model.maxes.map((l) => [l.key, l.value]),
    ["squat", "deadlift", "bench", "ohp"].map((k) => [k, training.trainingMax[k]])
  );
  for (const lift of model.maxes) {
    const first = training.progress[lift.key][0];
    assert.equal(lift.since, first[0]);
    assert.equal(lift.gain, training.trainingMax[lift.key] - first[1]);
  }
  // Nothing poses as today's session: no phase, set count, date of the visit or timer.
  assert.deepEqual(Object.keys(model).sort(), ["asOf", "maxes", "program", "recordedDate", "unit"]);
  assert.equal(JSON.stringify(training), original);
});

test("the wall screen carries five elements, dated, in plain words", () => {
  const lines = trainingScreenLines(trainingDashboardModel(training));
  assert.deepEqual(Object.keys(lines), ["caption", "labels", "values", "program", "asOf"]);
  assert.equal(lines.caption, "Training maxes, lb");
  assert.deepEqual(lines.labels, ["Squat", "Deadlift", "Bench", "Press"]);
  assert.deepEqual(lines.values, ["315", "310", "235", "130"]);
  assert.equal(lines.asOf, "Last logged Oct 15, 2026");
  assert.doesNotMatch(JSON.stringify(lines), /today|now|session|live|!/i);
  assert.equal(trainingWeight(235, "kg"), "106.6");
});

test("each look letters the same layout in its own colours, with one accent mark", () => {
  const model = trainingDashboardModel(training),
    lines = trainingScreenLines(model),
    words = [lines.caption, ...lines.labels.flatMap((label, i) => [label, lines.values[i]]), lines.program, lines.asOf];
  assert.equal(screenLook("thermal"), "realistic", "a heat picture keeps the realistic lettering; thermal-world.mjs warms the panel");
  assert.equal(screenLook("bogus"), "realistic");
  for (const look of Object.keys(SCREEN_LOOKS)) {
    const { g, calls } = recorder(),
      before = JSON.stringify(model);
    drawTrainingScreen(g, model, look);
    assert.equal(JSON.stringify(model), before);
    assert.ok(calls.some(([fn, a, b]) => fn === "scale" && a === 2 && b === 2));
    const texts = calls.filter(([fn]) => fn === "fillText");
    assert.deepEqual(
      texts.map(([, s]) => s),
      words,
      `${look} draws exactly the five elements`
    );
    // Two type sizes plus one small caption size.
    const sizes = new Set(texts.map((c) => Number(c.at(-1).match(/(\d+)px/)[1])));
    assert.equal(sizes.size, 3, `${look} uses three sizes`);
    assert.ok(Math.max(...sizes) >= 96, "the numbers read from across the room");
    const accent = SCREEN_LOOKS[look].accent;
    assert.equal(calls.filter(([fn, , , , , style]) => fn === "fillRect" && style === accent).length, 1, `${look} uses its accent once`);
  }
});
