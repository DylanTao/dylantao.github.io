const fs = require("node:fs"),
  path = require("node:path");
const { WORK, EMISSION } = process.env;
let src = fs
  .readFileSync(path.join(EMISSION, "draw.cjs"), "utf8")
  .replaceAll("__dirname", "process.env.EMISSION")
  .replace('const native = rear || process.argv.includes("--texture");', "const native = true;")
  .replace(
    'let code = read(process.env.EMISSION, "radiance.wgsl");',
    `let code=read(process.env.EMISSION,"radiance.wgsl").replace("fs(incoming:Out)","fs(incoming:Out,@builtin(sample_index) sampleID:u32)").replace("incoming.energy.rgb*gain,1.","incoming.energy.rgb*gain,f32(1u<<sampleID)");`
  )
  .replace('["alone", "opaque", "whole"]', '["opaque"]')
  .replaceAll('file("energy" + mode)', 'file("membership")');
if (!src.includes("sampleID")) throw Error("bad replacement");
const dst = path.join(WORK, "identity.cjs");
fs.writeFileSync(dst, src);
require(dst);
