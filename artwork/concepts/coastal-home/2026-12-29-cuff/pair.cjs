// Preserve native pixels. Baseline at left, 0.11 candidate at right.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { PNG } = require("pngjs");
const root = path.resolve(process.argv[2]);
const data = JSON.parse(fs.readFileSync(path.join(root, "lit.json")));
assert.equal(data.rows.length, 22);
assert(data.rows.every((r) => r.repeat === 0));
const gap = 6,
  width = 340;
const windows = [
  ["tripod-0.5", 550, 226, 430],
  ["inspection-0.5", 38, 137, 168],
  ["inspection-0.625", 38, 137, 168],
];
const pair = new PNG({ width: width * 2 + gap, height: windows.reduce((h, row) => h + row[3] + gap, -gap) });
pair.data.fill(255);
let top = 0;
for (const [id, x, y, h] of windows) {
  for (const [i, k] of ["original", "candidate"].entries()) {
    const image = PNG.sync.read(fs.readFileSync(path.join(root, id + "-" + k + ".png")));
    PNG.bitblt(image, pair, x, y, width, h, i * (width + gap), top);
  }
  top += h + gap;
}
fs.writeFileSync(path.join(root, "lit.png"), PNG.sync.write(pair));
