// Preserve the verified material. Replace the albedo output with R32 depth
// and a group label to identify unobscured pixels on the same frozen frame.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const root = process.env.WORK;
const read = (name) => fs.readFileSync(path.join(root, name), "utf8");
function patch(src, original, updated) {
  assert.equal(src.split(original).length, 2, original);
  return src.replace(original, () => updated);
}
let shade = read("shade.wgsl");
shade = patch(shade, "@location(1) albedo:vec4f", "@location(1) albedo:vec2f");
shade = patch(shade, "vec4f(m.diffuse,u.penumbra.y)", "vec2f(v.clip.z,u.penumbra.y)");
// Unweathered control over every sandstone draw, including the foundation.
shade = patch(shade, "u.flags.z==1. && u.penumbra.y>1.", "u.flags.z==1.");
fs.writeFileSync(path.join(root, "depth.wgsl"), shade);
let driver = read("full.cjs");
driver = patch(driver, '"material", "incident", "shade"', '"material", "incident", "depth"');
driver = patch(
  driver,
  'targets: [0, 1, 2].map(() => ({ format: "rgba16float" }))',
  'targets: [0, 1, 2].map(i => ({ format: i===1?"rg32float":"rgba16float" }))'
);
driver = patch(
  driver,
  '[0, 1, 2].map(() => device.createTexture({ size: [w, h], format: "rgba16float"',
  '[0, 1, 2].map(i => device.createTexture({ size: [w, h], format: i===1?"rg32float":"rgba16float"'
);
fs.writeFileSync(path.join(root, "depth-run.cjs"), driver);
execFileSync(process.execPath, [path.join(root, "depth-run.cjs"), "depth"], { stdio: "inherit" });
