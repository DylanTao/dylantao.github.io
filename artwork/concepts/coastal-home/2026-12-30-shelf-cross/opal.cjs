const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const base = process.env.WORK;
let s = fs.readFileSync(path.join(base, "cross-check.cjs"), "utf8");
for (const [a, b] of [
  ['code.includes("float fibers = grainNoise")&&', ""],
  ["float hash31(vec3 p)", "float installationLine(vec3 p,"],
  ["surfacePoint,pigment", "installWorldPosition,1."],
  ["normal,height", "normal,0."],
  ["dFdx(height),dFdy(height),xScale,yScale", "0."],
  ["window.woodHandle=program;meta.wood=", "meta.wood="],
  ["meta.surface={attrs,values,shaders};", "window.woodHandle=program;meta.surface={attrs,values,shaders};"],
]) {
  assert(s.includes(a), a);
  s = s.replaceAll(a, b);
}
s = s.replace("for(let k=1;k<=4;k++){", "for(const k of [1,2,4]){");
fs.writeFileSync(path.join(base, "opal.cjs"), s);
