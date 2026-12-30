// Same flight, different direction. Keep the orbit and verify both matrices.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
let src = fs.readFileSync(path.join(__dirname, "native-sky.cjs"), "utf8").replaceAll("\r\n", "\n");
function change(a, b) {
  assert.equal(src.split(a).length, 2, a);
  src = src.replace(a, () => b);
}
change(
  "dome.position.copy(camera.position);",
  "const low=camera.matrixWorldInverse.toArray();if(pose){camera.rotateX(1.05);camera.updateMatrixWorld(true)} dome.position.copy(camera.position);"
);
change("view: camera.matrixWorldInverse.toArray(),", "low,view: camera.matrixWorldInverse.toArray(),");
change("assert.deepEqual(f[k], baseline.frames[i][k],", 'assert.deepEqual(k==="view"?f.low:f[k], baseline.frames[i][k],');
new Function("require", src)(require);
