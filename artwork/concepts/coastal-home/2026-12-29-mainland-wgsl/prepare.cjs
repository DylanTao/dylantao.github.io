// Generate the test in WORK, leaving the foundation study and site untouched.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const archive = "artwork/concepts/coastal-home/2026-12-29-foundation-wgsl";
const work = process.env.WORK;
assert(work && path.resolve(work) !== path.resolve(archive));
const read = (name, dir = archive) => fs.readFileSync(path.join(dir, name), "utf8").replaceAll("\r\n", "\n");
const save = (name, code) => fs.writeFileSync(path.join(work, name), code);
function patch(s, a, b) {
  assert.equal(s.split(a).length, 2, "Expected one source site for " + a);
  return s.replace(a, () => b);
}
execFileSync(process.execPath, [path.join(archive, "prepare.cjs")]);
let harness = read("frames.cjs", work);
if (process.argv.includes("--noon")) harness = patch(harness, "2026-12-25T16:15:00-08:00", "2026-04-02T12:53:00-07:00");
save("frames.cjs", harness);
const original = "/^coast_continuous_cliff_foundation(?:_[234])?$/";
const sandstone = "/^(?:coast_continuous_cliff_foundation(?:_[234])?|core_carved_mainland001(?:_1)?|core_carved_mainland002(?:_2)?)$/";
function selection(name) {
  return patch(patch(read(name), original, sandstone), "seen !== 4", "seen !== 8");
}
let capture = selection("capture.js");
capture = patch(capture, "uniform int labPass;", "uniform float labGroup;uniform int labPass;");
capture = patch(capture, "vec4(material.diffuseColor,1.)", "vec4(material.diffuseColor,labGroup)");
capture = patch(
  capture,
  "gl.uniform1i(loc, pass);",
  [
    "gl.uniform1i(loc,pass);",
    'const group=record.o.name.startsWith("core_carved_mainland002")?2:record.o.name.startsWith("core_carved_mainland001")?3:1;',
    'gl.uniform1f(gl.getUniformLocation(p,"labGroup"),group);',
  ].join("\n")
);
// Check that the five input textures can actually be shared across linked programs.
capture = patch(capture, "let pass = -1,", "const shared=new Map();\n  let pass = -1,");
capture = patch(
  capture,
  "if (draws.length === 0) {",
  [
    "const activeUnit=gl.getParameter(gl.ACTIVE_TEXTURE);",
    "try{",
    ' for (const key of ["slfPositions","slfMoments","slfCoefficients","directionalShadowMap[0]","envMap"]){',
    "  gl.activeTexture(gl.TEXTURE0+uniforms[key]);",
    "  const texture=gl.getParameter(gl.TEXTURE_BINDING_2D);",
    '  if(!texture||(shared.has(key)&&shared.get(key)!==texture))throw Error("Unshared texture "+key);',
    "  shared.set(key,texture);",
    " }",
    "}finally{gl.activeTexture(activeUnit)}",
    "if (draws.length === 0) {",
  ].join("\n")
);
save("capture.js", capture);
save("inject.js", selection("inject.js"));
for (const file of ["inject.cjs", "water.cjs", "compare.py", "material.wgsl"]) save(file, read(file));

let incident = patch(read("incident.wgsl"), "points:array<SpotLamp,10>,", "points:array<SpotLamp,10>, well:array<vec4f,6>,");
save("incident.wgsl", incident + "\n" + read("well.wgsl", __dirname));
let shade = patch(read("shade.wgsl"), "if(u.flags.z>0.)", "if(u.flags.z==1. && u.penumbra.y>1.)");
shade = patch(
  shade,
  "illum+=installed*INV_PI*m.diffuse;",
  ["illum+=installed*INV_PI*m.diffuse;", "if(u.flags.z!=2.){illum+=wellIncident(v.world,worldN)*INV_PI*m.diffuse;}"].join("\n")
);
shade = patch(shade, "vec4f(m.diffuse,1.),", "vec4f(m.diffuse,u.penumbra.y),");
save("shade.wgsl", shade);
let replay = read("full.cjs");
replay = patch(
  replay,
  "if (a.length !== 872",
  [
    "if(u.wellAperture){",
    " a.push(...u.wellAperture,...u.wellPatch,...u.wellRegionMin,u.wellEnabled,...u.wellRegionMax,u.wellSquash,...u.wellExit,0,...u.wellPatchRadiance,0);",
    "}else{a.push(...Array(24).fill(0));}",
    "if (a.length !== 896",
  ].join("\n")
);
replay = patch(
  replay,
  'u[p + "penumbraCos"],\n      0,',
  ['u[p + "penumbraCos"],', 'd.name.startsWith("coast_")?1:d.name.startsWith("core_carved_mainland001")?3:2,'].join("\n")
);
replay = patch(
  replay,
  "const { images, ...raw } = input;",
  ["const { images, ...raw } = input;", "for(const row of raw.draws){", " delete row.uniforms.labGroup;", " delete row.uniforms.labPass;", "}"].join(
    "\n"
  )
);
replay = patch(replay, "control = await draw(1),", "control = await draw(1), noWell = await draw(2),");
replay = patch(replay, "count, actual, control, repeat", "count, actual, control, noWell, repeat");
replay = patch(replay, "[...actual, control[0]]", "[...actual, control[0], result.noWell[0]]");
save("full.cjs", replay);
