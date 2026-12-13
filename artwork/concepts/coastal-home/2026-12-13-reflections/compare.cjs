const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { PNG } = require("pngjs");

const { screenshotDiffRatio } = require(path.resolve("test/visual/helpers"));

function capture(folder, name) {
  const match = fs
    .readdirSync(folder)
    .map((item) => path.join(folder, item, name))
    .filter((p) => fs.existsSync(p));
  if (match.length !== 1) throw new Error(`Expected one matching ${name} under ${folder}`);
  return fs.readFileSync(match[0]);
}

function compare(file) {
  const [first, second] = process.argv.slice(2, 4).map((dir) => capture(dir, file));
  const [a, b] = [first, second].map((bytes) => PNG.sync.read(bytes));
  if (!a || !b || a.width !== b.width || a.height !== b.height) throw new Error("Frames must have matching dimensions");
  let changed = 0;
  let absolute = 0;
  let largestDelta = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    let delta = 0;
    for (let c = i; c < i + 4; ++c) {
      const difference = Math.abs(a.data[c] - b.data[c]);
      if (c < i + 3) absolute += difference;
      delta = Math.max(delta, difference);
    }
    if (delta) changed++;
    largestDelta = Math.max(largestDelta, delta);
  }
  const digest = (image) => createHash("sha256").update(image.data).digest("hex");
  return {
    file,
    pixels: a.width * a.height,
    changed,
    largestDelta,
    meanRGBDelta: absolute / (3 * a.width * a.height),
    visualTestRatio: screenshotDiffRatio(first, second),
    before: digest(a),
    after: digest(b),
  };
}

const files = ["bath-living-day.png", "bath-living-night.png", "bath-bedroom-day.png", "bath-bedroom-night.png", "before-pause.png", "paused.png"];
console.log(JSON.stringify(files.map(compare), null, 2));
