const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { PNG } = require("pngjs");
const dir = path.resolve(".jekyll-cache/visual-qa/cel-timing");
const tag = process.argv[2] || "stair-key1";
const read = (suffix) => fs.readFileSync(path.join(dir, tag + suffix));
const { log, errors, result } = JSON.parse(read(".json"));
assert.deepEqual(errors, []);
const count = require("../../../../assets/models/home/manifest.json").walk.mainEntryRoute.length;
assert.equal(log.at(-1).label, "walk end at waypoint " + count + " of " + count);
assert(result.frames > 0 && result.crossings.length > 0);
const sheet = new PNG({ width: 3 * 192, height: 108 * result.crossings.length });
for (const [i, frame] of result.crossings.entries()) {
  for (let col = 0; col < 3; col++) {
    const f = PNG.sync.read(read("-f" + frame.t + "-" + col + ".png"));
    assert.equal(f.width, 192);
    assert.equal(f.height, 108);
    PNG.bitblt(f, sheet, 0, 0, 192, 108, col * 192, i * 108);
  }
}
fs.writeFileSync(path.join(dir, tag + "-crossings.png"), PNG.sync.write(sheet));
console.table(result.crossings);
