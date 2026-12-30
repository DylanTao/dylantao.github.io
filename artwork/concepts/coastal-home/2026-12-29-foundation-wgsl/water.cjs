// Reuse the captured-water experiment without writing to its archive or
// overwriting the current study's capture harness.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const root = process.env.WORK;
const paired = process.argv.includes("--paired");
const work = path.join(root, paired ? "water-paired" : "water-test");
fs.mkdirSync(work);
const src = "artwork/concepts/coastal-home/2026-12-29-reflection-color/prepare.cjs";
execFileSync(process.execPath, [src], { env: { ...process.env, WORK: work } });
const runner = fs
  .readFileSync(path.join(work, "water.cjs"), "utf8")
  .replace('frames=path.join(__dirname,group,"captures");', 'frames=path.join(__dirname,"..","swap-"+group,"captures");')
  .replace(
    / const raw=JSON.parse[\s\S]+? const result=await page.evaluate/,
    ' const kinds=["first","repeat","reference","material","control"];\n const result=await page.evaluate'
  );
assert(runner.includes('"swap-"+group') && runner.includes('"reference","material","control"'));
const selected = paired ? runner.replace('["first","repeat","reference","material","control"]', '["reference","material","control"]') : runner;
if (paired) assert(selected !== runner);
fs.writeFileSync(path.join(work, "compare.cjs"), selected);
execFileSync(process.execPath, [path.join(work, "compare.cjs")], { stdio: "inherit" });
