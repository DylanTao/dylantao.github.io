// Standalone display of the independent color buffer. No reference image is sampled.
const { PNG } = require("pngjs"),
  fs = require("node:fs"),
  path = require("node:path");
const run = process.argv[2];
let count = 0;
const input = fs.readFileSync(path.join(run, "rigged/shader-lit.bin"));
const frame = new PNG({ width: 640, height: 360 });
const srgb = (x) => (x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055);
for (let j = 0; j < 640 * 360; j++) {
  const i = (359 - Math.floor(j / 640)) * 640 + (j % 640);
  const valid = input.readFloatLE(i * 16 + 12) === 1;
  if (valid) count++;
  for (let c = 0; c < 3; c++) {
    const x = Math.max(0, input.readFloatLE(i * 16 + 4 * c)) * 4;
    frame.data[4 * j + c] = valid ? Math.round(255 * srgb(x / (1 + x))) : [25, 33, 43][c];
  }
  frame.data[4 * j + 3] = 255;
}
console.log(count);
fs.writeFileSync(process.argv[3], PNG.sync.write(frame));
