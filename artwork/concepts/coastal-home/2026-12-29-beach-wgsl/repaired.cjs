const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const work = process.env.WORK;
const read = (k) => fs.readFileSync(path.join(work, k), "utf8");
const save = (k, s) => fs.writeFileSync(path.join(work, k), s);
function patch(s, a, b) {
  assert.equal(s.split(a).length, 2, a);
  return s.replace(a, () => b);
}
const mat = patch(
  read("material.wgsl"),
  "let rough=mix(.96,.34,1.-smoothstep(-7.30,-7.03,p.y));",
  "let layer=swash(p.xz,max(length(dpdx(p.xz)),length(dpdy(p.xz))),c,mix(.96,.34,1.-smoothstep(-7.30,-7.03,p.y)));c=layer.rgb;let rough=layer.a;"
);
save("swash.wgsl", mat + "\n" + fs.readFileSync(path.join(__dirname, "swash.wgsl"), "utf8"));
let driver = patch(read("full.cjs"), '["material", "incident", "shade"]', '["swash", "incident", "shade"]');
driver = patch(
  driver,
  "const incident = [",
  'const o=draws.find(d=>d.name==="coast_long_sloping_beach").uniforms;const buf=[...o.surfBounds,...o.surfSize,o.surfEnabled,o.surfPoolCount,...[0,1,2,3].flatMap(i=>o["surfPool["+i+"]"])];if(buf.length!==24||!buf.every(Number.isFinite))throw Error("Surf block"); const incident = ['
);
driver = patch(
  driver,
  'tex("directionalShadowMap[0]"),',
  'tex("directionalShadowMap[0]"), tex("surfAtlas"),tex("surfLine"),{buffer:upload(new Float32Array(buf),B.UNIFORM)},'
);
save("swash.cjs", driver);
