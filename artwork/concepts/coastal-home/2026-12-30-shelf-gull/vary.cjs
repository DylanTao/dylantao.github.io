const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const [base, target, mode] = process.argv.slice(2);
fs.mkdirSync(path.join(target, "rigged"), { recursive: true });
for (const k of ["rig.json", "assets.json", "preflight.json"]) fs.copyFileSync(path.join(base, k), path.join(target, k));
fs.cpSync(path.join(base, "supported"), path.join(target, "supported"), { recursive: true });
for (const pass of ["identity", "coverage", "independent", "samples"]) {
  let file = path.join("rigged", pass + ".cjs");
  let src = fs.readFileSync(path.join(base, file), "utf8");
  let i = src.indexOf("let code=") + 9,
    j = src.indexOf(";\nconst mip", i);
  let code = JSON.parse(src.slice(i, j));
  function patch(x, y) {
    assert.equal(code.split(x).length, 2, x);
    code = code.replace(x, y);
  }
  if (mode === "separate") {
    patch(
      "let v=d.view*(d.model*vec4f(posed(xyz,vid,d),1.));",
      "let localPoint=posed(xyz,vid,d);let v=d.view*select(d.model*vec4f(localPoint,1.),vec4f(localPoint,1.),d.energy.a<0.);"
    );
  }
  if (mode === "weighted" || mode === "combined") {
    for (const k of "xyzw")
      patch(
        "local+=palette(mat+8u+4u*joint." + k + ")*vertex*weight." + k + ";",
        "local=fma(palette(mat+8u+4u*joint." + k + ")*vertex,vec4f(weight." + k + "),local);"
      );
  }
  if (mode === "matrix" || mode === "combined") {
    patch("fn posed(", "fn mv(m:mat4x4f,p:vec4f)->vec4f{return fma(m[3],vec4f(p.w),fma(m[2],vec4f(p.z),fma(m[1],vec4f(p.y),m[0]*p.x)));}\nfn posed(");
    for (const k of "xyzw") patch("palette(mat+8u+4u*joint." + k + ")*vertex", "mv(palette(mat+8u+4u*joint." + k + "),vertex)");
    patch("palette(mat)*detail[a]", "mv(palette(mat),detail[a])");
    patch("palette(mat+4u)*local", "mv(palette(mat+4u),local)");
  }
  fs.writeFileSync(path.join(target, file), src.slice(0, i) + JSON.stringify(code) + src.slice(j));
}
