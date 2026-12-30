const fs = require("node:fs"),
  assert = require("node:assert/strict");
let s = fs.readFileSync("stone.wgsl", "utf8");
for (const [a, b] of [
  ["vec2i(1216,1280)", "vec2i(1152,1280)"],
  ["vec2i(830,510)", "vec2i(894,510)"],
]) {
  assert.equal(s.split(a).length, 2);
  s = s.replace(a, b);
}
fs.writeFileSync("stone.wgsl", s);
let c = fs.readFileSync("prepare.cjs", "utf8");
const line = c.split("\n").filter((v) => v.includes("report.groups.filter(g=>g.covered"));
assert.equal(line.length, 1);
fs.writeFileSync("prepare.cjs", c.replace(line[0], "// Only complete material footprints are eligible."));
