// Compare the captured mirrors with exactly the same GL depth and wave inputs.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const mode = process.argv[2];
assert(["before", "after"].includes(mode));
const work = path.join(process.env.WORK, mode);
const src = "artwork/concepts/coastal-home/2026-12-29-reflection-color/prepare.cjs";
execFileSync(process.execPath, [src], { env: { ...process.env, WORK: work } });
const names = mode === "before" ? ["first", "repeat", "late", "raw", "aligned"] : ["first", "repeat", "late"];
const runner = fs
  .readFileSync(path.join(work, "water.cjs"), "utf8")
  .replace('frames=path.join(__dirname,group,"captures");', 'frames=path.join(__dirname,"swap-"+group,"captures");')
  .replace("{approach:[0,2,7],crossing:[0,16]}", "{approach:[0,2,7]}")
  .replace(
    / const raw=JSON.parse[\s\S]+? const result=await page.evaluate/,
    " const kinds=" + JSON.stringify(names) + ";\n const result=await page.evaluate"
  );
assert(runner.includes('"swap-"+group') && runner.includes('"late"') && !runner.includes("crossing:[0,16]"));
const output = path.join(work, "run-waves.cjs");
fs.writeFileSync(output, runner);
execFileSync(process.execPath, [output], { stdio: "inherit" });
