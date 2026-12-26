const { PNG } = require("pngjs"),
  fs = require("fs"),
  path = require("path");
const tag = process.argv[2] || "after",
  read = (name) => PNG.sync.read(fs.readFileSync(path.join(".jekyll-cache/visual-qa/cel-timing", name + ".png"))),
  a = read("before"),
  b = read(tag),
  combo = new PNG({ width: a.width, height: 4 * 121 });
for (const [i, y] of [164, 902].entries()) for (const [j, img] of [a, b].entries()) PNG.bitblt(img, combo, 0, y, a.width, 121, 0, (i * 2 + j) * 121);
fs.writeFileSync(path.join(".jekyll-cache/visual-qa/cel-timing", tag + "-pair.png"), PNG.sync.write(combo));
const [prev, now] = ["before", tag].map((name) => JSON.parse(fs.readFileSync(path.join(".jekyll-cache/visual-qa/cel-timing", name + ".json"))));
const assert = require("node:assert/strict");
assert.deepEqual(prev.contacts, now.contacts);
for (const id of Object.keys(now.samples)) if (id !== "cosmic") assert.deepEqual(prev.samples[id], now.samples[id]);
console.log("unchanged contacts and six other looks");
