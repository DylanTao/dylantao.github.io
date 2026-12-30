const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { WORK, EMISSION } = process.env;
let src = fs.readFileSync(path.join(EMISSION, "draw.cjs"), "utf8").replaceAll("\r\n", "\n");
function patch(a, b) {
  assert.equal(src.split(a).length, 2, a);
  src = src.replace(a, () => b);
}
patch('const native = rear || process.argv.includes("--texture");', "const native=true;");
patch(
  'let code = read(__dirname, "radiance.wgsl");',
  `
let code=read(process.env.EMISSION,"radiance.wgsl");
code=code.replace("@location(1) @interpolate(flat) energy:vec4f","@location(1) @interpolate(flat) id:u32").replace("-v.z,item.energy","-v.z,id");
code=code.slice(0,code.indexOf('@fragment'))+'@fragment fn fs(incoming:Out,@builtin(sample_index) q:u32)->@location(0) vec4f{var mask=vec4f(0.);mask[q]=packet[incoming.id].energy.x;return mask;}';
`
);

src = src.replaceAll('file("energy" + mode)', 'file("identity")').replace('["alone", "opaque", "whole"]', '["opaque"]');
patch("const keys =", "for(const [i,o] of draws.entries())o.lamp={radiance:[i+1,0,0],fog:false}; const keys =");
patch("if (!d.write && !d.lamp) continue;", "if (!d.write) continue;");
src =
  src.slice(0, src.indexOf("    const blank = fs.readFileSync")) +
  src.slice(src.indexOf("    for (const [variant, raw]"), src.indexOf("      const data = fs.readFileSync(file(")) +
  src.slice(src.indexOf("\n    }\n  } finally {"));
assert(!src.includes("blackMip0"));
fs.writeFileSync(path.join(WORK, "ids.cjs"), src);
require(path.join(WORK, "ids.cjs"));
