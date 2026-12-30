const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const [base, out] = process.argv.slice(2);
fs.mkdirSync(path.join(out, "rigged"), { recursive: true });
for (const k of ["assets.json", "rig.json", "preflight.json"]) fs.copyFileSync(path.join(base, k), path.join(out, k));
fs.cpSync(path.join(base, "supported"), path.join(out, "supported"), { recursive: true });
for (const k of ["identity", "coverage", "independent", "samples"]) {
  let src = fs.readFileSync(path.join(base, "rigged", k + ".cjs"), "utf8");
  const old = "local+=palette(mat+8u+4u*joint.x)*vertex*weight.x;\\n local+=palette(mat+8u+4u*joint.y)*vertex*weight.y;";
  assert.equal(src.split(old).length, 2);
  const alt = "local=fma(palette(mat+8u+4u*joint.x)*vertex,vec4f(weight.x),palette(mat+8u+4u*joint.y)*vertex*weight.y);";
  src = src.replace(old, alt);
  fs.writeFileSync(path.join(out, "rigged", k + ".cjs"), src);
}
