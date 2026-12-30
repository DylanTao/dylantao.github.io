const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { WORK, ASH, HW } = process.env;
require(path.join(ASH, "prepare.cjs"));
const src = fs.readFileSync(path.join(HW, "build.cjs"), "utf8");
const guard = src.replace(/\[1700,\s*1500,\s*348,\s*260\]/, "[1536,1408,512,384]");
assert.notEqual(src, guard);
fs.writeFileSync(
  path.join(WORK, "base.cjs"),
  guard.replace(/path\.join\(__dirname,\s*(['"])diffuser\.wgsl\1\)/, 'path.join(process.env.HW,"diffuser.wgsl")')
);
const pathSamples = path.join(WORK, "variants.cjs");
let s = fs.readFileSync(pathSamples, "utf8");
const text = "let rgb=diffuseTerm+specularTerm;";
assert(s.includes(text));
s = s
  .replace(text, "let rgb=select(diffuseTerm+specularTerm,brassLight,isBrass);")
  .replace(
    "if(wood){return vec4f(diffuseTerm+specularTerm,1.);}",
    "if(wood){return vec4f(diffuseTerm+specularTerm,1.);}if(isBrass){return vec4f(brassLight,1.);}"
  );
fs.writeFileSync(pathSamples, s);
