// Reuse the original paired shaders and wind formulas without mutating the archives.
// Generate a standalone runner plus two browser modules in the experiment folder.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const out = process.env.OUT;
const archive = "artwork/concepts/coastal-home/2026-12-29-";
function read(p) {
  return fs.readFileSync(p, "utf8").replaceAll("\r\n", "\n");
}
const base = read(archive + "reflected/study.cjs");
assert(base.includes("(async () => {"));
const driver = base
  .slice(0, base.indexOf("(async () => {"))
  .replaceAll("__dirname", JSON.stringify(archive + "reflected"))
  .replace("const draw =", "const waterSource =")
  .replace("const shader =", "const waterShader =");
fs.writeFileSync(path.join(out, "run.cjs"), driver + "\n" + read(path.join(__dirname, "driver.cjs")));
