const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const [base, out, mode] = process.argv.slice(2);
fs.mkdirSync(path.join(out, "rigged"), { recursive: true });
for (const k of ["assets.json", "rig.json", "preflight.json"]) fs.copyFileSync(path.join(base, k), path.join(out, k));
fs.cpSync(path.join(base, "supported"), path.join(out, "supported"), { recursive: true });
for (const k of ["identity", "coverage", "independent", "samples"]) {
  let src = fs.readFileSync(path.join(base, "rigged", k + ".cjs"), "utf8");
  const mv = "fn mv(m:mat4x4f,p:vec4f)->vec4f{return fma(m[0],vec4f(p.x),fma(m[1],vec4f(p.y),fma(m[2],vec4f(p.z),m[3]*p.w)));} ";
  const old = "d.view*(d.model*vec4f(posed(xyz,vid,d),1.))";
  assert.equal(src.split(old).length, 2);
  const alt = "mv(d.view,d.model*vec4f(posed(xyz,vid,d),1.))";
  src = src.replace("@vertex fn vs", mv + "@vertex fn vs").replace(old, mode === "skin" ? "select(" + old + "," + alt + ",d.energy.w<0.)" : alt);
  fs.writeFileSync(path.join(out, "rigged", k + ".cjs"), src);
}
