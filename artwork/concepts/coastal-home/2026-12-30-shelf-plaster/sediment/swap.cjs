// Negative control. Change only the order of the two position derivatives.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const [dir, out] = process.argv.slice(2);
const a = "cross(dpdx(p),dpdy(p))",
  b = "cross(dpdy(p),dpdx(p))";
const c = fs.readFileSync(path.join(dir, "rigged/samples.cjs"), "utf8");
assert.equal(c.split(a).length, 2);
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, "samples.cjs"), c.replace(a, b));
