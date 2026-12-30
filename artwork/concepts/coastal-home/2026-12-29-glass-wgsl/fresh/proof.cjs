// Exact-size diagnostic crops of the first full-scene captures. A 3 px
// inset keeps antialiased edges out of the interior color percentiles.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { PNG } = require("pngjs");
const root = path.resolve(process.argv[2]);
const rows = JSON.parse(fs.readFileSync(path.join(root, "live.json")));
const w = 544,
  h = 320,
  gap = 8;
const grid = new PNG({ width: w * 2 + gap, height: h * 2 + gap });
grid.data.fill(255);
const stats = [];
assert.equal(rows.length, 4);
for (const [i, r] of rows.entries()) {
  const id = r.light + "-" + r.name;
  assert.equal(id, ["afternoon-larger", "afternoon-smaller", "noon-larger", "noon-smaller"][i]);
  const frame = (k) => PNG.sync.read(fs.readFileSync(path.join(root, id + k + ".png")));
  const a = frame(""),
    b = frame("-hidden");
  assert(a.width === 1024 && a.height === 640);
  const x0 = r.name === "larger" ? 278 : 196,
    y0 = 180;
  PNG.bitblt(a, grid, x0, y0, w, h, (i % 2) * (w + gap), Math.floor(i / 2) * (h + gap));
  const marked = new Uint8Array(a.width * a.height);
  for (let k = 0; k < marked.length; k++) {
    for (let c = 0; c < 3; c++) if (Math.abs(a.data[4 * k + c] - b.data[4 * k + c]) > 2) marked[k] = 1;
  }
  assert.equal(
    marked.reduce((s, x) => s + x, 0),
    r.glass.changed
  );
  const rgb = [[], [], []];
  for (let y = y0 + 3; y < y0 + h - 3; y++)
    for (let x = x0 + 3; x < x0 + w - 3; x++) {
      const k = y * a.width + x;
      if (!marked[k]) continue;
      let inside = true;
      for (let dy = -3; dy <= 3 && inside; dy++) for (let dx = -3; dx <= 3; dx++) if (!marked[k + dy * a.width + dx]) inside = false;
      if (inside) rgb.forEach((channel, c) => channel.push(a.data[4 * k + c]));
    }
  const n = rgb[0].length;
  assert(n > 1000);
  rgb.forEach((v) => v.sort((a, b) => a - b));
  const pct = (p) => rgb.map((v) => v[Math.floor(n * p)]);
  stats.push({ id, n, p10: pct(0.1), median: pct(0.5), p90: pct(0.9) });
}
console.log(stats);
fs.writeFileSync(path.join(root, "interior.json"), JSON.stringify(stats, null, 2) + "\n");
fs.writeFileSync(path.join(root, "pools.png"), PNG.sync.write(grid));
