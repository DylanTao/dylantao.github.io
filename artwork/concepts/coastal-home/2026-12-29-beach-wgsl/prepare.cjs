// Derive the eleven-draw study in WORK. Leave all prior studies intact.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const archive = "artwork/concepts/coastal-home/2026-12-29-mainland-wgsl";
const work = process.env.WORK;
assert(work && path.resolve(work) !== path.resolve(archive));
const read = (name, dir = work) => fs.readFileSync(path.join(dir, name), "utf8").replaceAll("\r\n", "\n");
const save = (name, code) => fs.writeFileSync(path.join(work, name), code);
function patch(s, a, b) {
  assert.equal(s.split(a).length, 2, "Expected one source site for " + a);
  return s.replace(a, () => b);
}
execFileSync(process.execPath, [path.join(archive, "prepare.cjs"), ...process.argv.slice(2)]);
function selection(name) {
  let s = patch(
    read(name),
    "|core_carved_mainland002(?:_2)?)$/",
    "|core_carved_mainland002(?:_2)?|coast_long_sloping_beach(?:_1)?|coast_shared_tide_pool_sea_glass)$/"
  );
  s = patch(s, "seen !== 8", "seen !== 11");
  return patch(
    s,
    'code.includes("float sandHeight = -.012*iron")',
    '(code.includes("float sandHeight = -.012*iron") || code.includes("vec4 sandWave=coastalSurfAt") || code.includes("#define SHADER_NAME tide pool sea glass"))'
  );
}
let capture = selection("capture.js");
const label =
  '(n=>n==="coast_long_sloping_beach"?4:n==="coast_long_sloping_beach_1"?5:n==="coast_shared_tide_pool_sea_glass"?6:n.startsWith("core_carved_mainland002")?2:n.startsWith("core_carved_mainland001")?3:1)';
capture = patch(
  capture,
  'record.o.name.startsWith("core_carved_mainland002")?2:record.o.name.startsWith("core_carved_mainland001")?3:1',
  label + "(record.o.name)"
);
capture = patch(
  capture,
  '"directionalShadowMap[0]","envMap"]',
  '"directionalShadowMap[0]","envMap",...(uniforms.surfSize?["surfAtlas","surfLine"]:[])]'
);
capture = patch(capture, "if (draws.length === 0) {", "if (draws.length === 0 || (uniforms.surfSize&&!maps.surfAtlas)) {");
capture = patch(
  capture,
  "envMap: [768, 1024],",
  "envMap: [768, 1024],...(uniforms.surfSize?{surfAtlas:[uniforms.surfSize[1],uniforms.surfSize[0]],surfLine:[uniforms.surfSize[0],1]}:{})"
);
capture = patch(capture, "of Object.entries(sizes)) {", "of Object.entries(sizes)) { if(maps[key])continue;");
capture = patch(capture, 'isHalf = key === "envMap"', 'isHalf = key === "envMap" || key.startsWith("surf")');
save("capture.js", capture);
save("inject.js", selection("inject.js"));
let mat = read("material.wgsl");
mat = patch(mat, "normal:vec3f, roughness:f32 }", "normal:vec3f, roughness:f32, spec:vec3f }");
mat = patch(mat, "dxy.z)));", "dxy.z)),vec3f(.04));");
save("material.wgsl", mat + "\n" + read("beach.wgsl", __dirname));
let shade = read("shade.wgsl");
shade = patch(
  shade,
  "var m=sandstone(v,front);",
  "var m:Material; if(u.penumbra.y==6.){m=seaGlass(v,front);}else if(u.penumbra.y>3.){m=beach(v,front);}else{m=sandstone(v,front);}"
);
shade = patch(shade, "u.penumbra.y>1.", "u.penumbra.y>3.");
shade = patch(shade, ".04*(1.-fresnel)+fresnel", "m.spec*(1.-fresnel)+fresnel");
shade = patch(shade, "vec3f(f*visibility*a2/(d*d))", "f*visibility*a2/(d*d)");
shade = patch(shade, "let single=.04*fab.x", "let single=m.spec*fab.x");
shade = patch(shade, "let average=.04+.96*.047619;", "let average=m.spec+(1.-m.spec)*.047619;");
shade = patch(
  shade,
  "illum+=reflected*single+(multi+m.diffuse*(1.-single-multi))*incoming*INV_PI;",
  "let total=single+multi; illum+=reflected*single+(multi+m.diffuse*(1.-max(max(total.x,total.y),total.z)))*incoming*INV_PI;"
);
save("shade.wgsl", shade);
let replay = read("full.cjs");
replay = patch(
  replay,
  "if (!d.ccw || u.isOrthographic || u.surfaceOctaves !== 3 || u.contactEnabled || u.metalness !== 0 || d.count % 3)",
  "const groupId=" +
    label +
    "(d.name); if (!d.ccw || u.isOrthographic || (groupId<4&&u.surfaceOctaves!==3) || u.contactEnabled || (groupId===6?u.metalness!==Math.fround(.12):u.metalness!==0) || d.count%3)"
);
replay = patch(
  replay,
  "u.coastalSoil,\n      u.shellCover,",
  "groupId<4?u.coastalSoil:groupId===6?0:Number(u.dryBeach),\n      groupId<4?u.shellCover:0,"
);
replay = patch(replay, 'd.name.startsWith("coast_")?1:d.name.startsWith("core_carved_mainland001")?3:2,\n      0,', "groupId,\n      u.metalness,");
save("full.cjs", replay);
// Additional native-only controls. Switches affect only the two beach draws.
let inject = read("inject.js");
inject = patch(
  inject,
  'code = code.replace("void main() {",',
  [
    'if(code.includes("vec4 sandWave=coastalSurfAt")){',
    ' const a=code.indexOf("if (sandWaveWeight>.001"),b=code.indexOf("vec3 p = surfacePoint;",a);',
    ' const end=code.indexOf("#ifdef USE_ALPHAMAP",b), rough="roughnessFactor = mix(.96,.34,1.0-smoothstep(-7.30,-7.03,surfacePoint.y));";',
    ' if(a<0||b<=a||end<=b||!code.includes(rough))throw Error("Check beach order");',
    ' code=code.slice(0,end)+"if(labWet==2){"+code.slice(a,b)+"}\\n"+code.slice(end);',
    ' code=code.replace("float sandWet=sandWave.a", "if(labWet==1){sandWave=vec4(0.);sandWaveWeight=0.;}\\nfloat sandWet=sandWave.a")',
    ' .replace(rough,rough+"\\nif(labWet==2){roughnessFactor=mix(roughnessFactor,.35,sandWet*.78);}")',
    ' .replace("void main() {", "uniform int labWet;\\nvoid main() {");',
    "}",
    'code = code.replace("void main() {",',
  ].join("\n")
);
inject = patch(inject, "selected = false,", "wet=0, selected = false,");
inject = patch(
  inject,
  "if (data === null) {",
  [
    "if(wet){",
    ' const p=gl.getParameter(gl.CURRENT_PROGRAM), loc=gl.getUniformLocation(p,"labWet");',
    " if(loc){",
    "  gl.uniform1i(loc,wet);",
    "  try{return fn.apply(gl,args);}finally{gl.uniform1i(loc,0);}",
    " }",
    "}",
    "if (data === null) {",
  ].join("\n")
);
inject = patch(inject, "...window.swap, repeat: null", "...window.swap, dry: null, reordered: null, repeat: null");
inject = patch(inject, "if (enc) {", 'wet=key==="dry"?1:key==="reordered"?2:0; if (enc) {');
save("inject.js", inject);

let water = read("water.cjs");
water = patch(
  water,
  'fs.writeFileSync(path.join(work, "compare.cjs"), selected);',
  'const so=paired||path.basename(root)==="frozen"?selected:selected.replace(\'["first","repeat","reference","material","control"]\',\'["first","repeat","reference","material","control","dry","reordered"]\');\nif(!paired&&path.basename(root)!=="frozen")assert(so!==selected);\nfs.writeFileSync(path.join(work,"compare.cjs"),so);'
);
save("water.cjs", water);

let depth = patch(read("depth.cjs", archive), "u.penumbra.y>1.", "u.penumbra.y>3.");
save("depth.cjs", depth);
let frozen = patch(read("frozen.py", archive), "j in [1,2,3]", "j in [1,2,3,4,5,6]");
save("frozen.py", patch(frozen, '"ceiling","changed"', '"ceiling","beach","tideline","glass","changed"'));

// Replay this historical defect after the shipping material has changed.
// Pin only the swash installer. All geometry, lighting and other modules
// continue to come from the local site.
if (process.argv.includes("--legacy-beach")) {
  const id = "703209987f1b2d91abbf4e875ee7ef5041688020";
  const old = execFileSync("git", ["show", id + ":assets/js/home-scene/coastal-surf-material.mjs"], { encoding: "utf8" });
  assert(old.includes(":swash-sand-v3") && old.includes("#include <color_fragment>"));
  save("original-beach.mjs", old);
  const handle = 'const ref = fs.readFileSync("assets/js/home-scene/reflection.mjs"';
  const hook =
    'await p.route(/\\/coastal-surf-material\\.mjs(?:\\?|$)/,r=>r.fulfill({path:path.join(__dirname,"original-beach.mjs"),contentType:"text/javascript"}));';
  save("frames.cjs", patch(read("frames.cjs"), handle, hook + "\n    " + handle));
}
