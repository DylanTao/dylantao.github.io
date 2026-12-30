// A graphic from packed numeric shadow outputs. Colors are a diagnostic encoding,
// not the displayed material. Each difference is marked even within a 4x4 block.
const fs = require("node:fs"),
  path = require("node:path");
const { PNG } = require(require.resolve("pngjs", { paths: [process.cwd()] }));
const [raw, out, index = "0"] = process.argv.slice(2);
const frame = JSON.parse(fs.readFileSync(path.join(raw, "frame" + index + ".json")));
const read = (dir, name) => {
  const b = fs.readFileSync(path.join(dir, name));
  return new Uint32Array(b.buffer, b.byteOffset, b.length / 4);
};
const a = read(raw, frame.reference),
  b = read(out, "gpu" + index + ".bin");
const owner = read(out, "owner" + index + ".bin");
const step = 4,
  W = frame.w / step,
  H = frame.h / step,
  pad = 8;
const png = new PNG({ width: (W + pad) * 3 + pad, height: H + pad * 2 });
for (let i = 0; i < png.data.length; i += 4) png.data.set([17, 28, 34, 255], i);
function put(x, y, k, c) {
  const j = ((H - y - 1 + pad) * png.width + x + pad + k * (W + pad)) * 4;
  png.data.set([...c, 255], j);
}
let changed = 0;
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    let u = 0,
      v = 0,
      delta = 0,
      tag = 0;
    for (let j = 0; j < step; j++)
      for (let i = 0; i < step; i++) {
        const k = (step * y + j) * frame.w + step * x + i;
        u += Math.max(0, Math.min(1, (0.565 - a[k] / 2 ** 32) / 0.17));
        v += Math.max(0, Math.min(1, (0.565 - b[k] / 2 ** 32) / 0.17));
        const d = Math.abs(a[k] - b[k]);
        if (d > delta) {
          delta = d;
          tag = owner[k] ? frame.draws[owner[k] - 1].shader : -1;
        }
      }
    u /= step ** 2;
    v /= step ** 2;
    const color = (t) => [19 + 221 * t, 35 + 195 * t, 43 + 151 * t];
    put(x, y, 0, color(u));
    put(x, y, 1, color(v));
    const diff = tag === 7 ? [255, 95, 55] : tag === 5 ? [236, 185, 59] : tag === 2 ? [86, 247, 192] : [204, 185, 255];
    put(x, y, 2, delta ? diff : [19 + 32 * u, 35 + 36 * u, 43 + 39 * u]);
    if (delta) changed++;
  }
fs.writeFileSync(path.join(out, "depth" + index + ".png"), PNG.sync.write(png));
console.log({ changedBlocks: changed });
