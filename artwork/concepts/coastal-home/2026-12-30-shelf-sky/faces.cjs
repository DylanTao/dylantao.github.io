const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const work = process.env.WORK;
for (const [name, formula] of [
  ["face", "select(-1.,1.,facing)*dot(round(incoming.normal),vec3f(1.,2.,3.)) + select(0.,10.,!facing)"],
  ["coarse", "floor(term*4.)"],
  ["fine", "fract(term*4.)"],
]) {
  let src = fs.readFileSync(path.join(work, "line.cjs"), "utf8");
  function patch(a, b) {
    assert.equal(src.split(a).length, 2, a);
    src = src.replace(a, () => b);
  }
  patch("const stable=true;", "const stable=false;");
  patch("result[id]=incoming.direct[channel]*term;", "if(incoming.direct.x>0.){result[id]=" + formula + ";}");
  patch('file("lineStable2")', 'file("' + name + '")');
  const dest = path.join(work, "faces.cjs");
  fs.writeFileSync(dest, src);
  require("child_process").execFileSync(process.execPath, [dest, process.argv[2]], { stdio: "inherit" });
}
