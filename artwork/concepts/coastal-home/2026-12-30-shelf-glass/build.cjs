const path = require("node:path"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const { OLD, EMISSION, WORK } = process.env;
const read = (root, n) => fs.readFileSync(path.join(root, n), "utf8").replaceAll("\r\n", "\n");
function edit(src, from, to) {
  assert.equal(src.split(from).length, 2, from);
  return src.replace(from, () => to);
}
let src = read(EMISSION, "draw.cjs").replaceAll("read(__dirname,", "read(process.env.EMISSION,");
src = edit(src, 'file("energynativeopaque")', 'path.join(process.env.WORK,"delta.bin")');
src = edit(
  src,
  "const manifest =",
  `code=code.replace("return vec4f(item.energy.rgb*gain,item.energy.a);","return vec4f(0.);");
assert(code.includes("return vec4f(0.);"));
const manifest =`
);
const i = src.indexOf("    const blank ="),
  j = src.indexOf("  } finally {", i);
assert(i > 0 && j > i);
src = src.slice(0, i) + `    fs.writeFileSync(path.join(process.env.WORK,'rear.bin'),Buffer.from(results.rear,'base64'));\n` + src.slice(j);
fs.writeFileSync(path.join(WORK, "rear.cjs"), src);
src = read(OLD, "replay.cjs").replaceAll("path.join(__dirname,", "path.join(process.env.OLD,");
src = edit(src, 'const file = (k) => path.join(root, i + "-" + k + ".bin");', 'const file = (k) => path.join(process.env.WORK,k+".bin");');
src = edit(src, '["both", "noRefracted"]', '["off","on","flat"]');
src = edit(src, "for (const rebuild of [false, true])", "for (const rebuild of [true])");
fs.writeFileSync(path.join(WORK, "front.cjs"), src);
