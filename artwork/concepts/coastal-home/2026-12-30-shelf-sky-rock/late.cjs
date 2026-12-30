const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const [src, out] = process.argv.slice(2);
const join = path.join;
fs.mkdirSync(join(out, "rigged"), { recursive: true });
for (const name of ["preflight.json", "assets.json", "rig.json"]) fs.copyFileSync(join(src, name), join(out, name));
fs.cpSync(join(src, "supported"), join(out, "supported"), { recursive: true });
for (const name of ["identity", "coverage", "independent", "samples"]) {
  let code = fs.readFileSync(join(src, "rigged", name + ".cjs"), "utf8");
  function patch(a, b) {
    assert.equal(code.split(a).length, 2, a);
    code = code.replace(a, b);
  }
  if (name === "independent" || name === "samples") {
    patch("if(!covered(incoming.sun)){return vec4f(0.);}", "");
    if (name === "samples") patch("let rgb=light;", "let rgb=light*select(0.,1.,covered(incoming.sun));");
    else patch("return vec4f(light+emission,1.);", "return vec4f(light+emission,1.)*select(0.,1.,covered(incoming.sun));");
  }
  fs.writeFileSync(join(out, "rigged", name + ".cjs"), code);
}
