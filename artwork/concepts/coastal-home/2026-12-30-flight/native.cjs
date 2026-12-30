// Node 24. Reuse the same materials, diagnostic shader and visit as the eleven-draw experiment.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { moveCamera, views } = require("./camera.cjs");
const source = fs.readFileSync(process.argv[3], "utf8").replaceAll("\r\n", "\n");
function part(a, b) {
  const start = source.indexOf(a),
    end = source.indexOf(b, start + 1);
  assert(start >= 0 && end > start);
  return source.slice(start, end);
}
function worldLights(T, camera, scene, u) {
  const matches = (v, k) => v.toArray().every((x, i) => Math.fround(x) === u[k][i]);
  const lights = [];
  scene.traverseVisible((o) => {
    if (o.isLight && o.layers.test(camera.layers)) lights.push(o);
  });
  function record(kind, key) {
    const position = (l) => new T.Vector3().setFromMatrixPosition(l.matrixWorld);
    const direction = (l) => position(l).sub(position(l.target));
    const view = camera.matrixWorldInverse;
    const found = lights.filter(
      (l) =>
        l[kind] &&
        (kind === "isDirectionalLight"
          ? matches(direction(l).transformDirection(view), key + ".direction")
          : matches(position(l).applyMatrix4(view), key + ".position"))
    );
    if (!found.length) throw Error("No world transform " + key + " " + JSON.stringify(lights.map((l) => [l.type, l.name])));
    const l = found[0];
    if (kind === "isSpotLight" && !matches(direction(l).transformDirection(view), key + ".direction")) throw Error("Spot aim");
    return { position: position(l).toArray(), direction: l.target ? direction(l).toArray() : null };
  }
  return {
    sun: record("isDirectionalLight", "directionalLights[0]"),
    spot: record("isSpotLight", "spotLights[0]"),
    points: Array.from({ length: 7 }, (_, i) => record("isPointLight", "pointLights[" + i + "]")),
  };
}
const readHeader = part("// Three external camera", "// The older port");
let grab = part("function grab(e,", "// Move large views")
  .replace("w, h, empty", "w, h, empty, pose, anchor")
  .replace(
    "const camera = beauty.camera,",
    "const moveCamera=" +
      moveCamera +
      ";const worldLights=" +
      worldLights +
      ";const camera=anchor?beauty.camera:moveCamera(T,beauty.camera.clone(),pose),"
  )
  .replace(
    "view: camera.matrixWorldInverse.toArray(),",
    "pose, worldLights:worldLights(T,camera,scene,draws[0].uniforms),near:camera.near,far:camera.far,view: camera.matrixWorldInverse.toArray(),"
  )
  .replace("if (draws.length === 0) {", "if (draws.length === 0 && anchor) {")
  .replace("pass = 1; pass <= 5;", "pass = 1; pass <= 5;")
  .replace("images.push(image);", "images.push(image);")
  .replace("albedo: images[0], surface: images[1], ", "");
let capture = part("async function capture(browser)", "async function render(shader)")
  .replace('const frames = process.argv.includes("--pilot") ? [0] : [0, 1, 2, 2]', "const frames=[null,...views]")
  .replace("for (const [i, k] of frames.entries()) {", "for (const [i, poseInput] of frames.entries()) {const k=0;")
  .replace("if (i < 3) {", "if (i === 0) {")
  .replace('empty: process.argv.includes("--empty")', "empty:false,anchor:!i,pose:poseInput")
  .replace("assert(record.eye.every", "if (!i) assert(record.eye.every")
  .replace(
    "const samples = await collectFrame();",
    "if (i) assert.deepEqual(record.worldLights,result[0].worldLights);const samples = await collectFrame();"
  )
  .replace('save(i + "-camera.json", json(record));', 'save(i + "-camera.json", json(record));');
assert(capture.includes("pose:poseInput") && capture.includes("if (i === 0)"));
const code =
  readHeader +
  part("function install()", "function grab(e,") +
  grab +
  part("// Move large views", "async function capture(browser)") +
  capture +
  `
(async()=>{fs.mkdirSync(out);const browser=await chromium.launch({channel:"chromium",args:["--use-angle=d3d11","--ignore-gpu-blocklist"]});
try{await capture(browser)}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1})`;
new Function("require", "views", code)(require, views);
