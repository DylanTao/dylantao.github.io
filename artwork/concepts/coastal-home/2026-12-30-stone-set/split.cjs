// Use one native frame for both passes. The geometry pass has no access to WebGL lighting.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const [src, out] = process.argv.slice(2);
assert(path.isAbsolute(out) && !out.toLowerCase().startsWith(process.cwd().toLowerCase()));
const load = (n) => fs.readFileSync(path.join(src, n));
const info = JSON.parse(load("inputs.json"));
fs.mkdirSync(out);
function copy(file) {
  fs.writeFileSync(path.join(out, file), load(file), { flag: "wx" });
}
for (const name of Object.keys(info.assets)) {
  assert(/^\d+-(position|color|idx|normal)$/.test(name));
  copy(name + ".bin");
}
for (const [i, f] of info.frames.entries()) {
  delete f.maps;
  assert.equal(f.draws.length, 11);
  assert.equal(f.omitted.length, 0);
  for (const d of f.draws) delete d.uniforms;
  for (const name of ["albedo", "surface", "depth"]) copy(i + "-gl-" + name);
}
fs.writeFileSync(path.join(out, "inputs.json"), JSON.stringify(info, null, 2) + "\n", { flag: "wx" });
