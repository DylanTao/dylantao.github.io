const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict"),
  { execFileSync } = require("node:child_process");
const { EMISSION, WORK, OLD } = process.env;
const root = process.argv[2],
  file = (k) => path.join(root, "0-" + k + ".bin");
const rd = (k) => new Float32Array(Uint8Array.from(fs.readFileSync(file(k))).buffer);
const lamp = rd("energynativeopaque"),
  rear = rd("energyrear"),
  resolved = rd("recon"),
  control = rd("control"),
  unlit = rd("blackMip0");
assert.deepEqual(control, rd("blackOpaqueMip0"));
assert.deepEqual(resolved, rd("repeat"));
const result = unlit.slice();
for (let j = 0; j < result.length; j++) if (j % 4 !== 3) result[j] += resolved[j] - control[j] + rear[j] - lamp[j];
fs.writeFileSync(file("combinedMip0"), Buffer.from(result.buffer));
const source = fs
  .readFileSync(path.join(OLD, "replay.cjs"), "utf8")
  .replace('["both", "noRefracted"]', '["combined"]')
  .replace("[false, true]", "[true]")
  .replaceAll("path.join(__dirname,", "path.join(process.env.OLD,");
fs.writeFileSync(path.join(WORK, "front.cjs"), source);
execFileSync(process.execPath, [path.join(WORK, "front.cjs"), root], { stdio: "inherit" });
