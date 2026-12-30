// One inspection frame in the existing mirror target, with a square,
// upright camera. Capture untouched live uniforms, attributes and textures.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const root = process.env.WORK,
  archive = "artwork/concepts/coastal-home/2026-12-29-beach-wgsl";
assert(root && path.resolve(root) !== path.resolve(archive));
const read = (k) => fs.readFileSync(path.join(root, k), "utf8").replaceAll("\r\n", "\n");
const save = (k, s) => fs.writeFileSync(path.join(root, k), s);
function patch(s, a, b) {
  assert.equal(s.split(a).length, 2, a);
  return s.replace(a, () => b);
}
for (const f of ["prepare.cjs", "repaired.cjs"]) execFileSync(process.execPath, [path.join(archive, f)]);
let capture = read("capture.js");
capture = patch(capture, "coast_continuous_cliff_foundation(?:_[234])?|core_carved_mainland001(?:_1)?|core_carved_mainland002(?:_2)?|", "");
capture = patch(capture, "seen !== 11", "seen !== 3");
save("capture.js", capture);
const eye = [9.7, -4.45, -11.08],
  focus = [8.7, -6.889, -8.534];
let harness = read("frames.cjs");
const inspection = [
  "if(window.readReflection){",
  "const probe=new THREE.PerspectiveCamera(48,1,.02,500);",
  "probe.position.set(" + eye + ");probe.lookAt(" + focus + ");probe.updateMatrixWorld(true);",
  "window.captureMirror(renderer,scene,probe,target);",
  "}else{renderer.render(scene,mirror);}",
].join("");
harness = patch(harness, '"window.captureMirror(renderer,scene,mirror,target);"', JSON.stringify(inspection));
harness = patch(harness, "const count = check ? 17 : 8;", "const count=1;");
const start = harness.indexOf("      const phase = i / (count - 1),"),
  end = harness.indexOf("      const [x, y, z] = eye");
assert(start > 0 && end > start);
harness = harness.slice(0, start) + "      const phase=0,seconds=5,eye=[" + eye + "],focus=[" + focus + "];\n" + harness.slice(end);
harness = patch(
  harness,
  "assert(Math.hypot(...eye.map((v, j) => v - meta.eye[j])) < 0.001 && meta.mix === 1 && meta.nearest);",
  "assert(meta.mix===1 && meta.nearest);"
);
harness = patch(
  harness,
  "data.push({ ...meta, seconds, phase });",
  "data.push({inspection:{eye,focus,fov:48,near:.02,far:500},seconds,backend:meta.backend,w:meta.w,h:meta.h,frame:meta.frame});"
);
save("still.cjs", harness);
let mat = patch(read("swash.wgsl"), "let m=u.penumbra.z;", "let m=select(u.penumbra.z,0.,u.flags.z==1.);");
mat = patch(mat, "if(size.z<.5", "if(u.flags.z==2.||size.z<.5");
save("swash.wgsl", mat);
let shade = patch(read("shade.wgsl"), "if(u.flags.z==1. && u.penumbra.y>3.){m.diffuse=u.diffuse.rgb*v.color;}", "");
shade = patch(shade, "if(u.flags.z!=2.)", "if(true)");
shade = patch(shade, "@location(2) nr:vec4f,", "@location(2) nr:vec4f,\n @location(3) depth:vec2f,");
shade = patch(shade, "vec4f(m.normal,m.roughness));", "vec4f(m.normal,m.roughness),vec2f(v.clip.z,u.penumbra.y));");
save("shade.wgsl", shade);
let driver = patch(read("swash.cjs"), "approach: [0, 2, 7], crossing: [0, 16]", "approach: [0]");
driver = patch(
  driver,
  'targets: [0, 1, 2].map(() => ({ format: "rgba16float" }))',
  'targets: [0,1,2,3].map(i => ({ format: i===3?"rg32float":"rgba16float" }))'
);
driver = patch(
  driver,
  '[0, 1, 2].map(() => device.createTexture({ size: [w, h], format: "rgba16float"',
  '[0,1,2,3].map(i => device.createTexture({ size: [w, h], format: i===3?"rg32float":"rgba16float"'
);
driver = patch(driver, "size: bytes * 3", "size: bytes * 4");
driver = patch(driver, "[0, 1, 2].map((i) => new Uint8Array", "[0,1,2,3].map((i) => new Uint8Array");
driver = patch(driver, "actual[2] === repeat[2]", "actual[2] === repeat[2] && actual[3] === repeat[3]");
save("pool.cjs", driver);

// Test the cap placement on the same still, restore it before handing back
// the scene, and keep the intervention outside the WebGPU input.
const fix = readSource("seat.mjs").replace("export function seatTidePools", "function seatTidePools");
capture = fix + "\n" + capture;
capture = patch(
  capture,
  "window.readReflection.snapshot = { draws, maps, images, calls, triangles };",
  [
    "let geo;scene.traverse(o=>{if(o.material?.name==='golden coastal sandstone'&&o.geometry.attributes.position.count===26751)geo=o.geometry});",
    "if(!geo){window.readReflection.fail(Error('No coast mesh'));window.readReflection=null;return;}const position=geo.attributes.position,orig=position.array.slice();",
    "const picture=()=>{const a=new Uint16Array(w*h*4);renderer.readRenderTargetPixels(target,0,0,w,h,a);return encode(a);};",
    "const original=picture();let seated,seatDepth;",
    "try{",
    " if(seatTidePools(window.originalPoolMesh)!==128){window.readReflection.fail(Error('Cap check '+[position.count,geo.index.count,position.getY(688),position.getY(13183),geo.index.array[2061]]));window.readReflection=null;return;}",
    " renderer.clear();renderer.render(scene,camera);seated=picture();",
    " seatDepth=encode(window.readPoolDepth(target));",
    "}finally{",
    " position.array.set(orig);position.needsUpdate=true;renderer.clear();renderer.render(scene,camera);",
    "}",
    "if(picture()!==original)throw Error('Native repeat failed');",
    "window.readReflection.snapshot = { draws, maps, images, calls, triangles, seated, seatDepth };",
  ].join("\n")
);
save("capture.js", capture);
harness = patch(harness, "window.trialEnd = () => {", "window.readPoolDepth=readDepth;window.trialEnd = () => {");
harness = patch(
  harness,
  'fs.writeFileSync(path.join(out, i + ".json"),',
  [
    'for(const [key,ext] of [["seated","hdr"],["seatDepth","depth"]]){',
    ' fs.writeFileSync(path.join(out,i+"-seated."+ext),Buffer.from(snapshot[key],"base64"));delete snapshot[key];',
    "}",
    'fs.writeFileSync(path.join(out, i + ".json"),',
  ].join("\n")
);
save("still.cjs", harness);
function readSource(k) {
  return fs.readFileSync(path.join(__dirname, k), "utf8").replaceAll("\r\n", "\n");
}

harness = patch(
  harness,
  'const ref = fs.readFileSync("assets/js/home-scene/reflection.mjs"',
  [
    'const source=fs.readFileSync("assets/js/home-scene/north-cap.mjs","utf8").replace("export function joinBeachSand(root) {","export function joinBeachSand(root) {root.traverse(o=>{if(o.material?.name===\\"golden coastal sandstone\\"&&o.geometry.attributes.position.count===26751){ const m={material:o.material,geometry:o.geometry};window.originalPoolMesh={traverse:fn=>fn(m)};}});");',
    'assert(source.includes("originalPoolMesh"));',
    'await p.route("**/home-scene/north-cap.mjs*",r=>r.fulfill({contentType:"text/javascript",body:source}));',
    'const ref = fs.readFileSync("assets/js/home-scene/reflection.mjs"',
  ].join("\n")
);
save("still.cjs", harness);
// Later releases can already seat the caps before the renderer sees them.
// To repeat the original intervention use the earlier installer with the
// new export disabled only inside this page, without changing the checkout.
if (process.argv.includes("--legacy")) {
  const old = execFileSync("git", ["show", "0e5c0ead26:assets/js/home-scene/north-cap.mjs"], { encoding: "utf8" });
  assert(old.includes("export function joinBeachSand(root) {") && !old.includes("seatTidePools"));
  save("raw-cap.mjs", old + "\nexport function seatTidePools(){return 0;}\n");
  save(
    "still.cjs",
    patch(harness, 'fs.readFileSync("assets/js/home-scene/north-cap.mjs","utf8")', 'fs.readFileSync(path.join(__dirname,"raw-cap.mjs"),"utf8")')
  );
}
