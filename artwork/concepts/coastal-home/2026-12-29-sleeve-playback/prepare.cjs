// Instrument the archived XPBD strip trial without editing the source.
const fs = require("node:fs"),
  path = require("node:path"),
  z = require("node:zlib"),
  assert = require("node:assert/strict");
const out = process.env.OUT;
const file = path.resolve("artwork/concepts/coastal-home/2026-12-29-sleeves/strip.mjs");
let code = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
function patch(a, b) {
  assert(code.includes(a));
  code = code.replace(a, b);
}
patch(
  "  return pack;",
  `
  writeFileSync(resolve(process.env.OUT,id+"-"+track+"-"+side+".ref"),Buffer.from(new Float32Array(trace.flat()).buffer));
  const header = Buffer.alloc(4);
  header.writeUInt32LE(pack.length);
  return Buffer.concat([header,pack]);`
);
patch(
  "  const entry = {\n    id,\n    one:",
  `
  writeFileSync(resolve(process.env.OUT,id+".dat"),Buffer.concat(packs));
  const entry = {
    id,
    one:`
);
fs.writeFileSync(path.join(out, "generated.mjs"), code);
require("node:child_process").execFileSync(process.execPath, [path.join(out, "generated.mjs"), "0"], { stdio: "inherit" });
const { bundles } = JSON.parse(fs.readFileSync(path.join(out, "pair0.json")));
const player = z.gzipSync(fs.readFileSync(path.join(__dirname, "player.mjs"), "utf8").replace(/\r\n/g, "\n"), { level: 6 }).length;
fs.writeFileSync(
  path.join(out, "sizes.csv"),
  ["figure,both_sides_three_clips_gzip,player_gzip,total_gzip", ...bundles.map((b) => [b.id, b.both, player, b.both + player])].join("\n") + "\n"
);
