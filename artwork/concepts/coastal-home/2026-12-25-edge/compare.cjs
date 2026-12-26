const { PNG } = require("pngjs"),
  fs = require("node:fs"),
  path = require("node:path");
const out = path.resolve(".jekyll-cache/visual-qa/cel-timing"),
  tag = process.argv[2] || "bluff",
  control = process.argv[3] || "base";
const read = (name) => PNG.sync.read(fs.readFileSync(path.join(out, name + ".png")));
const pixel = (a, b) => {
  if (a.width !== b.width || a.height !== b.height) throw Error("camera size mismatch");
  let changed = 0,
    err = 0,
    peak = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    let delta = 0;
    for (let j = 0; j < 3; j++) {
      const d = Math.abs(a.data[i + j] - b.data[i + j]);
      err += d;
      delta = Math.max(delta, d);
    }
    peak = Math.max(peak, delta);
    if (delta) changed++;
  }
  return { mae: +(err / (a.width * a.height * 3)).toFixed(3), changed, peak };
};
const summary = [];
for (let i = 0; i < 6; i++) {
  const pre = read(control + "-waiting" + i),
    preview = read(tag + "-waiting" + i),
    end = read(tag + "-full" + i),
    old = read(control + "-full" + i);
  summary.push({ view: i, before: pixel(pre, old).mae, during: pixel(preview, end).mae, ...pixel(end, old) });
}
const w = read(control + "-waiting0").width,
  h = read(control + "-waiting0").height;
const sheet = new PNG({ width: w * 3, height: h * 2 });
for (const [j, i] of [0, 3].entries())
  for (const [k, stem] of [control + "-waiting", tag + "-waiting", tag + "-full"].entries())
    PNG.bitblt(read(stem + i), sheet, 0, 0, w, h, k * w, j * h);
fs.writeFileSync(path.join(out, tag + "-coast.png"), PNG.sync.write(sheet));
console.table(summary);
if (summary.some((row) => row.changed !== 0 || row.during >= row.before))
  throw Error("Check a changed view or a preview farther from the destination");
fs.writeFileSync(path.join(out, tag + "-coast.json"), JSON.stringify(summary));
