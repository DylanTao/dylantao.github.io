const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const [dir, root, variant] = process.argv.slice(2);
const dest = path.join(root, variant);
assert(["Fine", "Coarse"].includes(variant));
fs.mkdirSync(dest, { recursive: true });
for (const name of ["independent.cjs", "samples.cjs"]) {
  let s = fs.readFileSync(path.join(dir, name), "utf8");
  if (variant === "Fine" || variant === "Coarse") s = s.replaceAll("dpdx(", "dpdx" + variant + "(").replaceAll("dpdy(", "dpdy" + variant + "(");
  fs.writeFileSync(path.join(dest, name), s);
}
