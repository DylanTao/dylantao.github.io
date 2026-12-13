// Compare the previously shipped lines (left) with the current scene's (right).
// Project the decoded polylines directly, without the animated pen or page styling.
const fs = require("fs"),
  path = require("path"),
  zlib = require("zlib");
const { PNG } = require("pngjs");
const { pathToFileURL } = require("url");
const root = path.resolve(__dirname, "../../../..");
const base = path.join(__dirname, "previous");
const current = path.join(root, "assets/models/home");
const output = path.join(root, ".jekyll-cache/visual-qa/sketch-pairs");
async function main() {
  fs.mkdirSync(output, { recursive: true });
  const { decodeDrawing, drawingBytes } = await import(pathToFileURL(path.join(root, "assets/js/home-scene/loading-sketch-core.mjs")));
  const idxs = [base, current].map((dir) => JSON.parse(fs.readFileSync(path.join(dir, "loading-sketch.json"))));
  const width = 560,
    height = 346;
  function line(png, x0, y0, x1, y1, alpha) {
    const dx = x1 - x0,
      dy = y1 - y0;
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) * 1.5));
    for (let i = 0; i < n; i++) {
      const x = x0 + (dx * i) / n,
        y = y0 + (dy * i) / n;
      const xx = Math.floor(x),
        yy = Math.floor(y);
      for (let cx = xx; cx <= xx + 1; cx++)
        for (let cy = yy; cy <= yy + 1; cy++) {
          if (cx < 0 || cy < 0 || cx >= png.width || cy >= png.height) continue;
          const j = 4 * (cy * png.width + cx),
            pt = alpha * (1 - Math.abs(x - cx)) * (1 - Math.abs(y - cy));
          for (let z = 0; z < 3; z++) png.data[j + z] = Math.round(png.data[j + z] * (1 - pt) + [40, 48, 53][z] * pt);
        }
    }
  }
  for (const key of Object.keys(idxs[0].views)) {
    const png = new PNG({ width: 2 * width + 8, height });
    png.data.fill(255);
    const sizes = [];
    for (let v = 0; v < 2; v++) {
      const dir = v ? current : base;
      const idx = idxs[v],
        payload = idx.views[key],
        src = path.join(dir, payload.file || "loading-sketch.json");
      const data = fs.readFileSync(src);
      const drawing = decodeDrawing(await drawingBytes(payload.file ? JSON.parse(data) : payload), idx.grid, idx.range);
      sizes.push([drawing.strokes.length, zlib.gzipSync(data).length]);
      for (const st of drawing.strokes) {
        const a = st.points;
        for (let k = 2; k < a.length; k += 2) {
          const x = (t) => v * (width + 8) + (width + height * a[t]) / 2,
            y = (t) => (height + height * a[t + 1]) / 2;
          line(png, x(k - 2), y(k - 2), x(k), y(k), 0.39 + 0.09 * st.weight);
        }
      }
    }
    console.log(key, sizes);
    fs.writeFileSync(path.join(output, key + ".png"), PNG.sync.write(png));
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
