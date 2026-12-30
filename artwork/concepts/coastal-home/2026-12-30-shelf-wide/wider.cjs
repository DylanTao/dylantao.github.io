const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const [edge, dir] = process.argv.slice(2);
fs.mkdirSync(dir, { recursive: true });
const src = fs.readFileSync(path.join(edge, "cross-check.cjs"), "utf8");
const orig = "const rect={x:1216,y:1280,width:832,height:512};";
assert.equal(src.split(orig).length, 2);
fs.writeFileSync(path.join(dir, "cross-check.cjs"), src.replace(orig, "const rect={x:1152,y:1280,width:896,height:512};"));
for (const name of ["build.cjs", "draw.wgsl", "lights.wgsl"]) {
  let b = fs.readFileSync(path.join(edge, name), "utf8");
  if (name === "build.cjs") b = b.replaceAll("1216", "1152").replaceAll("832", "896");
  fs.writeFileSync(path.join(dir, name), b);
}
for (const k of ["results", "trial"]) fs.mkdirSync(path.join(dir, k), { recursive: true });
for (const k of ["results/final.wgsl", "results/independent.cjs", "trial/variants.cjs"]) fs.copyFileSync(path.join(edge, k), path.join(dir, k));
