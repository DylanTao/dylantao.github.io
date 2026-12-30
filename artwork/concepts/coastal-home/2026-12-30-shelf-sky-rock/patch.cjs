const path = require("node:path"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const [source, out] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const src = fs.readFileSync(path.join(source, "prepare.cjs"), "utf8").replaceAll("\r\n", "\n");
const old = src.split("\n").filter((line) => line.includes("envMapIntensity:kind>=4?.7:f.wood.values.envMapIntensity"));
assert.equal(old.length, 1);
fs.writeFileSync(path.join(out, "prepare.cjs"), src.replace(old[0], "// Keep Three scene.environmentIntensity for all untextured environment maps."));
for (const k of ["extra.cjs", "stone.wgsl"]) fs.copyFileSync(path.join(source, k), path.join(out, k));
