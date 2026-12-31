// Shift only the hash cell. Both interpolation and corner lookup start with
// floor and fract of the same unshifted coordinate, including near integer seams.
const port = require("./surface.cjs");
const assert = require("node:assert/strict");
function shade(...args) {
  let src = port.shade(...args);
  function edit(a, b) {
    assert.equal(src.split(a).length, 2, a);
    src = src.replace(a, () => b);
  }
  edit("fn seaNoise(p: vec2f) -> f32 {", "fn seaNoiseCell(p: vec2f, cellShift: vec2u) -> f32 {");
  edit("vec2u(vec2i(floor(p))+vec2i(65536));", "vec2u(vec2i(floor(p))+vec2i(65536))+cellShift;");
  edit("fn gust(world:", "fn seaNoise(p: vec2f)->f32{return seaNoiseCell(p,vec2u(0u));}\nfn gust(world:");
  edit("seaNoise(rot*BEND1+41.)", "seaNoiseCell(rot*BEND1,vec2u(41u))");
  return src;
}
module.exports = { ...port, shade };
