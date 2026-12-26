// node compare.cjs <first probe folder> <second probe folder>. Requires ImageMagick 7 and the Segoe UI font.
const { readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { execFileSync } = require("node:child_process");
const { PNG } = require("pngjs");
const assert = require("node:assert/strict");
const folders = process.argv.slice(2);
assert.equal(folders.length, 2);
const [before, after] = folders.map((folder) => JSON.parse(readFileSync(join(folder, "measurements.json"))));
for (const asset of ["manifest.json", "home-shell.glb", "detail-listening-bar.glb"]) assert.equal(before.sources[asset], after.sources[asset]);
const frames = ["top", "middle", "bottom", "repeat"];
const result = { before: before.sources, after: after.sources, shots: {} };
const args = ["-size", "1510x1190", "xc:#f3efe5", "-font", "C:/Windows/Fonts/segoeui.ttf", "-pointsize", "23", "-fill", "#282720"];
for (const [row, folder] of folders.entries()) {
  const y = 50 + row * 569;
  args.push("-annotate", "+20+" + (y - 16), row ? "Light follows the strip" : "Light stays at the top");
  for (const [index, frame] of frames.entries()) {
    const file = join(folder, frame + ".png"),
      capture = PNG.sync.read(readFileSync(file)),
      shot = (row ? after : before).shots[frame];
    const x = 20 + index * 370;
    assert.deepEqual([capture.width, capture.height], [1440, 900]);
    for (const key of ["eye", "minute", "fov", "target", "travel"]) assert.deepEqual(shot[key], before.shots[frame][key]);
    // Same rectangle at both exposures, including the upper light and the arched gate.
    let peak = { sum: -1 };
    for (let py = 224; py < 660; py++)
      for (let px = 706; px < 837; px++) {
        const i = (py * 1440 + px) * 4;
        const sum = capture.data[i] + capture.data[i + 1] + capture.data[i + 2];
        if (sum > peak.sum) peak = { x: px, y: py, sum };
      }
    const record = (result.shots[frame] ??= { travel: shot.travel });
    record[row ? "after" : "before"] = peak;
    args.push("(", file, "-crop", "360x508+582+186", "+repage", ")", "-geometry", "+" + x + "+" + y, "-composite");
    if (row) args.push("-annotate", "+" + x + "+1171", ["Upper stop", "Halfway down", "Beach stop", "Back at the top"][index]);
  }
  assert(readFileSync(join(folder, "top.png")).equals(readFileSync(join(folder, "repeat.png"))));
}
writeFileSync(join(folders[1], "comparison.json"), JSON.stringify(result, null, 2) + "\n");
execFileSync("magick", [...args, "-strip", "-quality", "87", join(folders[1], "beach.webp")]);
