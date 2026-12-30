const path = require("node:path"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const [kind, dir] = process.argv.slice(2);
function read(root, name) {
  return fs.readFileSync(path.join(root, name), "utf8").replaceAll("\r\n", "\n");
}
function write(name, s) {
  fs.writeFileSync(path.join(dir, name), s);
}
if (kind === "gl") {
  const anchor = "gl.shaderSource=function(shader,code){";
  const src = read(dir, "wood-check.cjs");
  assert.equal(src.split(anchor).length, 2);
  const glsl = read(__dirname, "cross.glsl").trim();
  const patch = `
 const start=code.indexOf("float installationLine(vec3 p,");
 if(start>=0){
  const end=code.indexOf("\\n}",start);
  if(end<0)throw Error("Missing line end");
  code=code.slice(0,start)+${JSON.stringify(glsl)}+code.slice(end+2);
 }
`;
  write(
    "cross-check.cjs",
    src.replace(anchor, () => anchor + patch)
  );
} else {
  assert.equal(kind, "wg");
  const src = read(dir, "independent.cjs");
  const raw = src.split("let code=")[1].split(";\nconst mip")[0];
  const w = JSON.parse(raw),
    start = w.indexOf("fn line(p:vec3f,"),
    end = w.indexOf("\n}", start);
  assert(start >= 0 && end > start);
  const fixed = w.slice(0, start) + read(__dirname, "cross.wgsl").trim() + w.slice(end + 2);
  write(
    "independent.cjs",
    src.replace(raw, () => JSON.stringify(fixed))
  );
  write("final.wgsl", fixed);
}
