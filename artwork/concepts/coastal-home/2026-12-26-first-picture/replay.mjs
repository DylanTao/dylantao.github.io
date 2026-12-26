// From the site root. Compare the source before this change with the working copy.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { performance } from "node:perf_hooks";
const root = "assets/js/home-scene/";
const old = execFileSync("git", ["show", "b2e4e4c50:" + root + "steam-density.mjs"], { encoding: "utf8" });
const current = readFileSync(root + "steam-density.mjs", "utf8");
const wind = pathToFileURL(resolve(root, "wind-field.mjs")).href;
async function factory(source) {
  const body = source.replace("./wind-field.mjs", wind);
  return (await import("data:text/javascript;base64," + Buffer.from(body).toString("base64"))).createSteamDensity;
}
const make = { before: await factory(old), after: await factory(current) };
const cases = [
  { grid: [18, 18, 18] },
  { grid: [7, 12, 13], step: 1 / 47, cooling: 0.27, thermalRise: 0.016, radius: 0.74, escape: 0.16 },
  { grid: [4, 40, 5], sourceRate: 4.7, dissipation: 0.53, escape: 1.9 },
  { grid: [24, 24, 24] },
];
function compare(a, b) {
  for (const channel of ["density", "temperature"]) assert.deepEqual(b.state[channel], a.state[channel]);
  assert.deepEqual(b.writeAtlas(), a.writeAtlas());
  assert.deepEqual({ ...b.evidence(), storageBytes: a.evidence().storageBytes }, a.evidence());
  for (const point of [
    [3, 3.14, 3.1],
    [2.21, 3.0075, 2.22],
    [3, 3, 2],
    [4.13, 3.7275, 4.14],
    [3.14, 3.19, 3.63],
  ])
    assert.deepEqual(a.sample(point), b.sample(point));
}
function advance(f, j) {
  f.setWind({ mean: [0.12 * Math.sin(j * 0.14), 0.04, -0.16], gust: 0.15 + j * 0.004, rate: 0.91 });
  f.advance(1 / 30, { fieldTime: 2 + j / 30, rise: j % 3 ? 0.6 : 1, sourceEnabled: j % 4 !== 0 });
}
for (const opts of cases) {
  const a = make.before(opts),
    b = make.after(opts);
  for (const f of [a, b]) f.prewarm(1.2);
  compare(a, b);
  for (let j = 0; j < 30; j++) {
    advance(a, j);
    advance(b, j);
    compare(a, b);
  }
  console.log("Exact match", opts.grid.join("×"), a.evidence().storageBytes, b.evidence().storageBytes);
}
const runs = { before: [], after: [] };
let baseline;
for (let round = 0; round < 8; round++) {
  const order = round % 2 ? ["after", "before"] : ["before", "after"];
  for (const name of order) {
    const f = make[name](cases[0]);
    const t = performance.now();
    f.prewarm(6);
    const t1 = performance.now();
    for (let j = 0; j < 60; j++) advance(f, j);
    const t2 = performance.now();
    if (!baseline) baseline = f;
    else compare(baseline, f);
    runs[name].push({ warm: t1 - t, tick: (t2 - t1) / 60 });
  }
}
for (const [name, rows] of Object.entries(runs)) {
  const median = (key) => {
    const values = rows.map((r) => r[key]).sort((a, b) => a - b);
    return (values[3] + values[4]) / 2;
  };
  console.log(name, JSON.stringify(rows));
  console.log(name, "median in ms", median("warm"), median("tick"));
}
