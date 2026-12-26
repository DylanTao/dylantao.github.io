const { PNG } = require("pngjs"),
  fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const dir = path.resolve(".jekyll-cache/visual-qa/stair-light");
const read = (name) => fs.readFileSync(path.join(dir, name));
const sets = process.argv.slice(2);
const frames = sets.map((tag) => {
  const { errors, report } = JSON.parse(read(tag + ".json"));
  assert.deepEqual(errors, []);
  return report.map((r) => {
    const png = PNG.sync.read(read(r.file));
    assert.equal(png.width, 640);
    assert.equal(png.height, 400);
    let mean = 0;
    for (let i = 0; i < png.data.length; i += 4) mean += 54 * png.data[i] + 183 * png.data[i + 1] + 19 * png.data[i + 2];
    mean /= 256 * 640 * 400;
    assert(mean > 2 && mean < 252);
    return { ...r, png, mean };
  });
});
const delta = (a, b) => {
  let error = 0,
    large = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    let diff = 0;
    for (let j = 0; j < 3; j++) diff += Math.abs(a.data[i + j] - b.data[i + j]);
    error += diff;
    large += diff > 3 * 20 ? 1 : 0;
  }
  return { mae: +(error / 3 / 640 / 400).toFixed(3), large: +((large / 640 / 400) * 100).toFixed(2) };
};
if (sets.length === 1) {
  for (let i = 1; i < frames[0].length; i++) {
    const a = frames[0][i - 1],
      b = frames[0][i];
    if (a.at !== b.at) continue;
    assert.deepEqual(a.eye, b.eye);
    assert.deepEqual(a.direction, b.direction);
    console.log(a.at, a.currentRoom, b.currentRoom, (b.mean - a.mean).toFixed(3), delta(a.png, b.png));
  }
} else {
  const indices = (process.env.SHOW || { level: "20,41,42,48,55", linen: "0,4,7,9,21,27", orbit: "0,1,8,10,11", steam: "0,1,4" }[sets[0]])
    .split(",")
    .map(Number);
  const scale = 2,
    w = 640 / scale,
    h = 400 / scale;
  const sheet = new PNG({ width: w * sets.length, height: h * indices.length });
  const numbers = [];
  for (let i = 0; i < frames[0].length; i++) {
    const a = frames[0][i],
      row = indices.indexOf(a.at);
    const entry = [a.at];
    for (const [col, group] of frames.entries()) {
      const b = group[i];
      assert.equal(a.at, b.at);
      if (sets[0] === "steam") {
        if (i === 1) assert.equal(col ? b.flags : b.distance, 0);
        if (i === 0 || i >= 3) assert.deepEqual(a.eye, b.eye);
        entry.push(b.distance, b.flags);
      } else if (sets[0] === "orbit") {
        if (col > 0) assert.deepEqual(b.hits, {});
        entry.push(
          b.arm.distance,
          Object.values(b.hits).reduce((s, h) => s + h, 0)
        );
      } else {
        assert.deepEqual(a.eye, b.eye);
        assert.deepEqual(a.direction, b.direction);
        if (col && sets[0] === "linen" && [0, 1, 13, 14, 15, 27].includes(i)) {
          let changed = 0,
            peak = 0;
          for (let k = 0; k < a.png.data.length; k += 4) {
            let d = 0;
            for (let c = k; c < k + 4; c++) d = Math.max(d, Math.abs(a.png.data[c] - b.png.data[c]));
            if (d) changed++;
            peak = Math.max(peak, d);
          }
          console.log("Door control", i, { changed, peak, identical: a.png.data.equals(b.png.data) });
          assert(peak <= 1 && changed < (640 * 400) / 10000, "Inspect the distant cloth control");
        }
      }
      entry.push(b.currentRoom, b.mean.toFixed(2), b.gain.toFixed(3), delta(a.png, b.png).mae);
      if (row < 0) continue;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const src = (y * scale * 640 + x * scale) * 4,
            dst = ((row * h + y) * sheet.width + col * w + x) * 4;
          for (let c = 0; c < 4; c++)
            sheet.data[dst + c] = Math.round(
              (b.png.data[src + c] + b.png.data[src + c + 4] + b.png.data[src + c + 2560] + b.png.data[src + c + 2564]) / 4
            );
        }
    }
    numbers.push(entry.join(","));
  }
  console.log(numbers.join("\n"));
  fs.writeFileSync(path.join(dir, sets.join("-") + ".png"), PNG.sync.write(sheet));
  fs.writeFileSync(
    path.join(dir, sets.join("-") + ".csv"),
    [
      "station",
      ...sets.flatMap((n) =>
        [...(sets[0] === "orbit" ? ["arm", "intersections"] : sets[0] === "steam" ? ["arm", "flags"] : []), "room", "luma", "gain", "mae"].map(
          (k) => n + "_" + k
        )
      ),
    ].join(",") +
      "\n" +
      numbers.join("\n") +
      "\n"
  );
}
