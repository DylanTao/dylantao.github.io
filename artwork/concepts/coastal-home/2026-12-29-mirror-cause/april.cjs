// Generate one matched approach and crossing through the spring light shaft.
// Reuse the mirror tap from the winter trial. No historical checkout needed.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const root = process.env.WORK;
assert(root && !fs.existsSync(root), "Use a fresh external directory");
fs.mkdirSync(root, { recursive: true });
const call = (name, args = [], env = process.env) => execFileSync(process.execPath, [name, ...args], { env, stdio: "inherit" });
call(path.join(__dirname, "prepare.cjs"));
let source = fs.readFileSync(path.join(root, "matched.cjs"), "utf8");
function swap(key, next) {
  assert.equal(source.split(key).length, 2, key);
  source = source.replace(key, () => next);
}
swap("ocean-spectrum|controller)", "ocean-spectrum|shadow-cache|controller)");
swap("2026-12-25T16:15:00-08:00", "2026-04-02T12:53:00-07:00");
const start = source.indexOf('    const check = process.argv.includes("--check");');
const end = source.indexOf("      const eye = check ?", start);
assert(start > 0 && end > start);
source =
  source.slice(0, start) +
  `
    for (const [i, phase, check] of [[0,0,false],[2,2/7,false],[7,1,false],[8,0,true],[9,1,true]]) {
      const seconds=check?3+phase*2:1.5+phase*1.4;
` +
  source.slice(end);
swap("0:48,2:62,7:76", "0:48,2:62,7:76,8:90,9:104");
const runner = path.join(root, "april.cjs");
fs.writeFileSync(runner, source);
for (const pass of ["early", "late"]) {
  call(runner, pass === "late" ? ["--late"] : [], { ...process.env, OUT: path.join(root, pass) });
}
