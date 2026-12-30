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
execFileSync(process.execPath, [path.join(archive, "prepare.cjs"), ...(process.argv.includes("--noon") ? ["--noon"] : [])]);
let capture = read("capture.js");
capture = patch(capture, "coast_continuous_cliff_foundation(?:_[234])?|core_carved_mainland001(?:_1)?|core_carved_mainland002(?:_2)?|", "");
capture = patch(capture, "coast_long_sloping_beach(?:_1)?|", "");
save("capture.js", capture);
const small = process.argv.includes("--small");
const eye = small ? [-13.25, -4.4707, -16.825] : [9.7, -4.45, -11.08],
  focus = small ? [-12.07, -6.7307, -15.265] : [8.7, -6.889, -8.534];
let harness = read("frames.cjs");
const inspection = [
  "if(window.readReflection){",
  "const probe=new THREE.PerspectiveCamera(48,1,.02,500);",
  "probe.position.set(" + eye + ");probe.lookAt(" + focus + ");probe.updateMatrixWorld(true);",
  "try{window.captureMirror(renderer,scene,probe,target);}catch(e){window.readReflection.fail(e);window.readReflection=null;throw e;}",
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

function block(s, a, b, v) {
  const i = s.indexOf(a),
    j = s.indexOf(b, i);
  assert(i >= 0 && j > i, a);
  return s.slice(0, i) + v + s.slice(j);
}
capture = patch(capture, "const shared=new Map();", "const shared=new Map();let time=5,unlit=false,clock=5,env=1;const states=[];");
capture = patch(
  capture,
  "gl.uniform1i(loc,pass);",
  [
    "gl.uniform1i(loc,pass);",
    "if(!gl.isEnabled(gl.BLEND)||gl.getParameter(gl.BLEND_SRC_RGB)!==gl.SRC_ALPHA||gl.getParameter(gl.BLEND_DST_RGB)!==gl.ONE_MINUS_SRC_ALPHA||gl.getParameter(gl.BLEND_SRC_ALPHA)!==gl.ONE||gl.getParameter(gl.BLEND_DST_ALPHA)!==gl.ONE_MINUS_SRC_ALPHA)throw Error('Unexpected film blend');",
    "if(pass>=0)gl.disable(gl.BLEND);",
    "const dark=gl.getUniformLocation(p,'envMapIntensity'),tick=gl.getUniformLocation(p,'poolClock');",
    "env=gl.getUniform(p,dark);clock=gl.getUniform(p,tick);",
    "gl.uniform1f(tick,time);if(unlit)gl.uniform1f(dark,0);",
  ].join("\n")
);
capture = patch(
  capture,
  "if (pass !== 0) return;",
  [
    "if(pass===0 && time===5 && !unlit && states.length<2){",
    " states.push({ccw:gl.getParameter(gl.FRONT_FACE)===gl.CCW,cull:gl.isEnabled(gl.CULL_FACE),count,clock,env});",
    "}",
    "if(pass!==0||draws.length||gl.getParameter(gl.FRONT_FACE)!==gl.CCW)return;",
  ].join("\n")
);
capture = patch(capture, "envMap: [768, 1024],", "poolDepth:[64,64],envMap: [768, 1024],");
capture = patch(capture, 'isByte = key.startsWith("directional")', 'isByte = key==="poolDepth"||key.startsWith("directional")');
capture = patch(capture, "gl.isEnabled(gl.CULL_FACE) ||", "gl.getParameter(gl.CULL_FACE_MODE)!==gl.BACK ||");
capture = patch(capture, "!gl.getParameter(gl.DEPTH_WRITEMASK) ||", "gl.getParameter(gl.DEPTH_WRITEMASK) ||");
capture = patch(
  capture,
  'gl.uniform1i(gl.getUniformLocation(p, "labPass"), 0);',
  [
    'gl.uniform1i(gl.getUniformLocation(p,"labPass"),0);',
    'gl.uniform1f(gl.getUniformLocation(p,"poolClock"),clock);',
    'gl.uniform1f(gl.getUniformLocation(p,"envMapIntensity"),env);',
    "if(pass>=0)gl.enable(gl.BLEND);",
  ].join("\n")
);
capture = patch(capture, "if (pass < 0 || cam !== camera", "if (pass === -1 || cam !== camera");
capture = patch(
  capture,
  "if (!/^(?:coast_shared_tide_pool_sea_glass)$/.test(o.name)) return;",
  ["if (o.name!=='coast_shared_tide_pool_sea_glass'){if(pass<0)return direct.apply(this,arguments);return;}", "if (pass===-2)return;"].join("\n")
);
capture = block(
  capture,
  "    for (pass = 0; pass <= outputs.length;",
  "  } finally {\n    renderer.renderBufferDirect",
  [
    "    const refs={},times=[5,5.175,5.35,5.7];",
    "    function picture(key,probe,dark=false){",
    "      seen=0;pass=probe;unlit=dark;renderer.clear();renderer.render(scene,camera);",
    "      if((pass!==-2 && !seen)||gl.getError()!==gl.NO_ERROR)throw Error('Draw '+key+' '+seen);",
    "      const a=new Uint16Array(w*h*4);renderer.readRenderTargetPixels(target,0,0,w,h,a);refs[key]=encode(a);",
    "    }",
    "    picture('base',-2);refs.depth=encode(window.readPoolDepth(target));",
    "    for(const [i,t] of times.entries()){",
    "      time=t;picture(i+'-raw',0);picture(i+'-albedo',1);picture(i+'-normal',2);picture(i+'-radiance',4);",
    "      picture(i+'-dark',0,true);picture(i+'-blend',-3);",
    "    }",
    "    time=5;picture('repeat',0);picture('restored',-3);",
    "    if(refs.repeat!==refs['0-raw']||refs.restored!==refs['0-blend'])throw Error('Failed restoration');",
    "    if(draws.length!==1||draws[0].count!==372)throw Error('No native film draw '+JSON.stringify(states));",
    "    window.readReflection.snapshot={draws,maps,refs,times,states,calls:1,triangles:124};",
    " ",
  ].join("\n") + "\n"
);
save("capture.js", capture);
harness = patch(harness, "window.trialEnd = () => {", "window.readPoolDepth=readDepth;window.trialEnd = () => {");
harness = patch(
  harness,
  'fs.writeFileSync(path.join(out, i + ".json"),',
  [
    'for(const [key,s] of Object.entries(snapshot.refs))fs.writeFileSync(path.join(out,key+".bin"),Buffer.from(s,"base64"));',
    "delete snapshot.refs;",
    'fs.writeFileSync(path.join(out, i + ".json"),',
  ].join("\n")
);
save("still.cjs", harness);
