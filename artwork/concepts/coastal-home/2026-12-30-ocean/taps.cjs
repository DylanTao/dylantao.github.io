// Six outputs alongside color and depth. Same native material as the main reference.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const entry = path.join(__dirname, "native-ocean.cjs");
let src = fs.readFileSync(entry, "utf8").replaceAll("\r\n", "\n");
const a = src.indexOf("const taps = detail"),
  b = src.indexOf("const outputs =", a);
assert(a > 0 && b > a);
src =
  src.slice(0, a) +
  `const taps={
 world:"vec4(rainSurfaceWorld,swashWeight)",
 coord:"vec4(oceanXZ,footprint,slopeVariance)",
 swash:"swashState",
 surf:"vec4(swashNormal,thinFilm)",
 ripple:"vec4(ripple,roughnessFactor)",
 lambert:"vec4(lambert,material.roughness)",
};
` +
  src.slice(b);
new Function("require", "__dirname", src)(require, __dirname);
