const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const dir = process.env.WORK;
assert(dir);
const source = fs.readFileSync("artwork/concepts/coastal-home/2026-12-29-reflected/frames.cjs", "utf8").replaceAll("\r\n", "\n");
const file = source
  .replace('const geometry = process.argv.includes("--geometry");', "const geometry = true;")
  .replace('path.resolve(__dirname, "../2026-12-29-mirror-geometry/capture.js")', 'path.join(__dirname,"capture.js")')
  .replace("console.log(snapshot.calls, snapshot.triangles, snapshot.arrays.length);", "console.log(snapshot.calls, snapshot.triangles);")
  .replace("sum + d[field]", 'sum + (field==="dc"?1:d.count/3)')
  .replace("}, 9500);", "}, 45000);");
assert(file.includes("capture.js") && file.includes('field==="dc"'));
fs.writeFileSync(path.join(dir, "frames.cjs"), file);
if (path.resolve(dir) !== path.resolve(__dirname)) fs.copyFileSync(path.join(__dirname, "capture.js"), path.join(dir, "capture.js"));
