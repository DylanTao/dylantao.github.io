const { PNG } = require("pngjs");
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const root = process.argv[2];
const places = { near: [680, 490], middle: [775, 411], far: [873, 390], walnut: [600, 440], horn: [503, 215] };
const luma = (data, i) => 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
function sample(img, [x, y]) {
  assert(img.width === 1440 && img.height === 900);
  const samples = [];
  for (let r = y - 4; r <= y + 4; r++) for (let c = x - 4; c <= x + 4; c++) samples.push(luma(img.data, (r * img.width + c) * 4));
  return +samples.sort((a, b) => a - b)[40].toFixed(2);
}
const scores = {};
for (const id of ["before", "after", "day"]) {
  const img = PNG.sync.read(fs.readFileSync(path.join(root, id, "saddles.png")));
  scores[id] = Object.fromEntries(Object.entries(places).map(([key, xy]) => [key, sample(img, xy)]));
}
console.table(scores);
for (const key of ["near", "middle", "far"]) assert(scores.after[key] > scores.before[key]);
for (const key of ["walnut", "horn"]) assert(Math.abs(scores.after[key] - scores.before[key]) < 1);
