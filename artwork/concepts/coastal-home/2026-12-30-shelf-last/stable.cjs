const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const [src, out, mode] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
for (const file of ["samples.cjs", "independent.cjs"]) {
  let code = fs.readFileSync(path.join(src, file), "utf8");
  const before = code;
  if (mode === "tangent") code = code.replaceAll("mix(u,v,p0/(p0-p1))", "(u+(v-u)*(p0/(p0-p1)))");
  if (mode === "blend") code = code.replaceAll("mix(u,v,p0/(p0-p1))", "(u*(1.-p0/(p0-p1))+v*(p0/(p0-p1)))");
  if (mode === "local") code = code.replace("const stable=false", "const stable=true");
  if (mode === "norm") code = code.replace("bump*inverseSqrt(dot(bump,bump))", "normalize(bump)");
  if (mode === "divide") code = code.replace("bump*inverseSqrt(dot(bump,bump))", "bump/length(bump)");
  if (mode === "factor") code = code.replace("abs(det)*normal-grad", "(abs(det)*normal)-(sign(det)*((dpdx(height)/xs)*r1+(dpdy(height)/ys)*r2))");
  assert(code !== before);
  fs.writeFileSync(path.join(out, file), code);
}
