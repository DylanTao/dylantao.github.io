const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict"),
  { execFileSync } = require("node:child_process");
const { WORK, OLD } = process.env;
let src = fs.readFileSync(path.join(OLD, "replay.cjs"), "utf8").replaceAll("\r\n", "\n");
const patch = (a, b) => {
  assert.equal(src.split(a).length, 2, a);
  src = src.replace(a, () => b);
};
patch(
  'for (const key of ["both", "noRefracted"])',
  'for(const key of ["both","black","alone","opaque","whole","nativewhole","nativeopaque","rear"])'
);
patch("for (const rebuild of [false, true])", 'for(const rebuild of key==="both"||key==="black"?[false,true]:[true])');
src = src.replaceAll("path.join(__dirname,", "path.join(process.env.OLD,");
const file = path.join(WORK, "port.cjs");
fs.writeFileSync(file, src);
execFileSync(process.execPath, [file, process.argv[2]], { stdio: "inherit" });
