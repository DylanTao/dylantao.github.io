// Run at repository root with Node. No browser or renderer is included.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { coffeeLevel } from "../../../../assets/js/home-desk/mug-physics.mjs";
const path = "assets/js/home-desk/spill.mjs";
const load = (source) => import("data:text/javascript;base64," + source.toString("base64"));
const old = await load(execFileSync("git", ["show", "70b197adc:" + path]));
const current = await load(readFileSync(path));
const desk = { left: -280, right: 170, back: -200, front: 150, cell: 2.8, edges: { front: true }, seed: 460 };
const slip = { x: -160, z: 40, w: 240, d: 60, angle: 0.2 };
const level = coffeeLevel(460),
  volume = level * old.FILM.mug,
  duration = 0.25 + level * 0.8,
  push = 46 + 34 * Math.min(1, level / duration),
  dt = 1 / 60;
function make(mod, paper) {
  const spill = mod.createSpill(desk);
  spill.setDesk({ slips: paper ? [slip] : [] });
  return spill;
}
function advance(spill, t) {
  if (t < duration)
    for (let d = 0; d < 2; d++) spill.land(23 + (t / duration) * 4, 62 + (t / duration) * 6, (volume * dt) / duration / 2, 0.27 * push, push);
  return spill.step(dt);
}
function sameState(a, b, frame) {
  for (const key of ["h", "damp", "stain", "ring", "paper"]) {
    assert.ok(Buffer.from(a[key].buffer).equals(Buffer.from(b[key].buffer)), key + " changed on frame " + frame);
  }
  for (const key of ["box", "mode", "beads", "deskFade", "dripping"]) assert.deepEqual(a[key], b[key]);
}
function compare(paper) {
  const a = make(old, paper),
    b = make(current, paper);
  let frames = 0;
  const drops = [];
  for (let t = 0; t < 34; t += dt) {
    const expected = advance(a, t);
    assert.deepEqual(advance(b, t), expected);
    if (expected.length) drops.push(frames);
    sameState(a, b, frames++);
  }
  assert.deepEqual(a.measure(), b.measure());
  return { frames, drops, totals: b.measure() };
}
function time(mod, paper) {
  const spill = make(mod, paper);
  const start = performance.now();
  for (let t = 0; t < 8; t += dt) advance(spill, t);
  return +(performance.now() - start).toFixed(2);
}
function median(xs) {
  const sorted = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}
const report = { node: process.version, platform: process.platform, baseline: "70b197adc", cases: {} };
for (const paper of [false, true]) {
  const parity = compare(paper);
  const before = [],
    after = [];
  for (let trial = 0; trial < 12; trial++) {
    if (trial % 2) after.push(time(current, paper));
    before.push(time(old, paper));
    if (!(trial % 2)) after.push(time(current, paper));
  }
  report.cases[paper ? "slip" : "bare"] = {
    parity,
    before,
    after,
    medianMs: [median(before), median(after)],
    percentSaved: +((1 - median(after) / median(before)) * 100).toFixed(2),
  };
}
// Several separated splashes on overlapping slips, a change of layout, a mug stamp,
// irregular updates and a long dry period exercise the moving bounds from both ends.
function scattered(mod) {
  const spill = mod.createSpill({ left: -110, right: 100, back: -85, front: 85, cell: 2.65, edges: {}, seed: 126 });
  spill.setDesk({ slips: [slip, { x: -55, z: -70, w: 85, d: 115, angle: -0.43 }] });
  return spill;
}
function scatterStep(spill, n) {
  if (n === 0) {
    spill.land(-83, 61, 1900, 220, 25);
    spill.land(68, -58, 2350, -230, 5);
    spill.land(-9, -29, 3000, 10, 15);
  }
  if (n === 42) spill.stamp(-9, -29, 14);
  if (n === 82) spill.setDesk({ slips: [{ x: -45, z: -45, w: 115, d: 105, angle: 0.37 }] });
  if (n === 126) spill.land(-5, 35, 1300, -45, -25);
  return spill.step(n < 320 ? [1 / 120, 1 / 30, 1 / 60, 0.064][n % 4] : 0.25);
}
const a = scattered(old),
  b = scattered(current);
let frames = 0;
do {
  assert.deepEqual(scatterStep(a, frames), scatterStep(b, frames));
  sameState(a, b, frames++);
} while (a.mode !== "asleep" && frames < 2320);
assert.deepEqual(a.measure(), b.measure());
report.scattered = { frames, totals: b.measure() };
console.log(JSON.stringify(report, null, 2));
