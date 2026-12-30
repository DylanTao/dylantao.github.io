const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { WORK, ASH } = process.env;
require(path.join(ASH, "build.cjs"));
const source = fs.readFileSync(path.join(WORK, "ash.cjs"), "utf8");
const marker = "if(!identifying&&shelfTarget&&";
const start = source.indexOf(marker),
  stop = source.indexOf(marker, start + 1);
assert(start > 0 && stop > start);
const capture = source
  .slice(start, stop)
  .replaceAll("meta.wood", "meta.brass")
  .replace("o.name==='core_private_bar__honey_ash'", "o.name==='Cube690'&&m.name==='brushed brass'")
  .replace("...(a.itemSize>=3?[a.getZ(i)]:[])", "...(a.itemSize>=3?[a.getZ(i)]:[]),...(a.itemSize>=4?[a.getW(i)]:[])");
const combined = (source.slice(0, start) + capture + source.slice(start)).replace(
  "x:1700,y:1500,width:348,height:260",
  "x:1536,y:1408,width:512,height:384"
);
assert(combined.includes("meta.brass={") && combined.includes("x:1536,y:1408"));
fs.writeFileSync(path.join(WORK, "brass.cjs"), combined);
