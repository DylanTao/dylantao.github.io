// Compare the central 90% of the rendered images, excluding the corner UI.
const fs = require("node:fs");
const { PNG } = require("pngjs");
const prefix = process.argv[2];
const linear = Array.from({ length: 256 }, (_, i) => {
  const s = i / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
});
for (const pose of ["08", "09", "10", "11", "14"]) {
  const image = PNG.sync.read(fs.readFileSync(prefix + "-pose" + pose + ".png"));
  const { width, height, data } = image;
  let r = 0,
    g = 0,
    b = 0,
    n = 0;
  for (let y = Math.floor(height * 0.05); y < height * 0.95; y++) {
    for (let x = Math.floor(width * 0.05); x < width * 0.95; x++) {
      const i = (y * width + x) * 4;
      r += linear[data[i]];
      g += linear[data[i + 1]];
      b += linear[data[i + 2]];
      n++;
    }
  }
  console.log(JSON.stringify({ pose, redOverBlue: r / b, luminance: (0.2126 * r + 0.7152 * g + 0.0722 * b) / n }));
}
