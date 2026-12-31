// UV controls are intentionally independent of the separate phase fix.
const assert = require("node:assert/strict");
const port = require("./surface.cjs");
const variant = process.env.SURF_COORDS || "base";
function coordinates(src, opt) {
  if (opt === "base") return src;
  assert(["fused", "inverse", "split", "weight"].includes(opt));
  const edit = (a, b) => {
    assert.equal(src.split(a).length, 2, "Missing anchor " + a);
    assert.notEqual(a, b);
    src = src.replace(a, () => b);
    assert(!src.includes(a));
  };
  if (opt === "weight") {
    edit("smoothstep(b.z,b.z+2.2,s)", "surfBlend(s-b.z)");
    return src + "\nfn surfBlend(p:f32)->f32 {let x=saturate(p*(1./2.2)); let x2=min(x*x,1.); return x2*(3.-2.*x);}\n";
  }
  for (const [name, num, den, size] of [
    ["lane", "p.x-b.x", "b.y-b.x", "size.x"],
    ["row", "s-b.z", "b.w-b.z", "size.y"],
  ]) {
    const lhs = "let " + name + " = ";
    const anchor = lhs + "(.5 + (" + num + ")/(" + den + ")*(" + size + "-1.))/" + size + ";";
    const scaled = "(" + num + ")/(" + den + ")";
    const scaledInv = "(" + num + ")*(1./(" + den + "))";
    const normalized = opt === "inverse" ? scaledInv : scaled;
    const centered = "fma(" + normalized + "," + size + "-1.,.5)";
    let expression = centered + "/" + size;
    if (opt === "inverse") expression = centered + "*(1./" + size + ")";
    if (opt === "split") expression = "(.5+abs(" + scaled + "*(" + size + "-1.)))/" + size;
    edit(anchor, lhs + expression + ";");
  }
  return src;
}
const shade = (...args) => coordinates(port.shade(...args), variant);
module.exports = { ...port, shade, coordinates };
if (require.main === module) {
  const path = require("node:path"),
    fs = require("node:fs");
  const dir = path.resolve("artwork/concepts/coastal-home/2026-12-30-waterline");
  const base = require(dir + "/sum.cjs").sum(require(dir + "/phase.cjs").phase(require(dir + "/ocean.cjs").oceanWGSL));
  const code = port.shade(base, "normal");
  const compare = process.argv[2];
  assert.equal(code, fs.readFileSync(compare + "/normal2/ocean.wgsl", "utf8").replaceAll("\r\n", "\n"));
  const seen = new Set();
  for (const mode of ["base", "fused", "inverse", "split", "weight"]) {
    const src = coordinates(code, mode);
    const hash = require("node:crypto").createHash("sha256").update(src).digest("hex");
    assert(!seen.has(hash));
    seen.add(hash);
    const file = compare + "/uv" + mode + "2/run.json";
    if (fs.existsSync(file)) assert.equal(hash, JSON.parse(fs.readFileSync(file)).shader);
    console.log(mode, hash);
  }
}
