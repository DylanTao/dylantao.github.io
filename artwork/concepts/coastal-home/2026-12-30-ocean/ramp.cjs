// Match the native polynomial and precompute its reciprocal in the target
// precision. A WGSL abstract-float quotient rounds differently from 1.f/2.2f.
const assert = require("node:assert/strict");
const upstream = require(process.env.SURF_INTEGER === "1" ? "./integer.cjs" : "./surface.cjs");
function shade(...args) {
  const coords = require("./coords.cjs");
  let s = coords.coordinates(upstream.shade(...args), "fused");
  const a = "smoothstep(b.z,b.z+2.2,s)";
  assert.equal(s.split(a).length, 2);
  s = s.replace(a, "runUp(s-b.z)");
  return (
    s +
    `
fn runUp(distanceAlong:f32)->f32{
 let h=saturate(distanceAlong*(1.0f/2.2f));
 let square=min(h*h,1.0f);
 return square*(3.0f-2.0f*h);
}
`
  );
}
module.exports = { ...upstream, shade };
