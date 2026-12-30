// Generate the prior line and draw harnesses without launching their GPU runs.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { SURFACE, WORK, HW } = process.env;
const save = (name, src) => fs.writeFileSync(path.join(WORK, name), src);
const original = fs.readFileSync(path.join(SURFACE, "math.cjs"), "utf8");
const prefix = original.split("fs.writeFileSync(run,")[0];
assert(prefix.length < original.length);
save("emit.cjs", prefix.replace("path.join(__dirname,", "path.join(process.env.SURFACE,") + "fs.writeFileSync(run,src);}");
const samples = fs.readFileSync(path.join(HW, "samples.cjs"), "utf8");
const shape = /(let src\s*=\s*fs\.readFileSync\([^\n]+?\));/;
assert(shape.test(samples));
save("variants.cjs", samples.replace(shape, "$1.replace('if(wood){return vec4f(diffuseTerm+specularTerm,1.);}', '');"));
