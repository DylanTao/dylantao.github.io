const fs = require("fs"),
  path = require("path"),
  assert = require("assert/strict");
const { WORK, EMISSION } = process.env;
const check = JSON.parse(fs.readFileSync(path.join(WORK, "boolean.json")));
for (const fmt of ["RGBA16F", "RGBA32F"]) assert.equal(check.formats[fmt].ok, true);
require(path.join(EMISSION, "build.cjs"));
let src = fs.readFileSync(path.join(WORK, "source.cjs"), "utf8");
const patch = (a, b) => {
  assert.equal(src.split(a).length, 2);
  src = src.replace(a, () => b);
};
patch("const geometries=new Map()", "let isolate=-1,rem=0;const geometries=new Map()");
patch(
  "    return draw.apply(this, arguments);",
  `    const result=draw.apply(this,arguments);
    if(isolate>=0&&cam===camera&&renderer.getRenderTarget()===populated&&--rem===0)erase(isolate);
    return result;`
);
patch(
  "  function picture(name, mode, pass, depth = false) {",
  `
  const p=gl.createProgram();
  for(const [type,text] of [[gl.VERTEX_SHADER,"#version 300 es\\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}"],[gl.FRAGMENT_SHADER,"#version 300 es\\nprecision highp float;out vec4 c;void main(){c=vec4(0.);}"]]){
    const shader=gl.createShader(type);gl.shaderSource(shader,text);gl.compileShader(shader);gl.attachShader(p,shader);
  }
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error('Program');
  function erase(q){
    if(gl.getParameter(gl.SAMPLES)!==4)throw Error('Not MSAA');
    const program=gl.getParameter(gl.CURRENT_PROGRAM);
    const states=[gl.DEPTH_TEST,gl.CULL_FACE,gl.BLEND,gl.SCISSOR_TEST,gl.STENCIL_TEST,gl.SAMPLE_ALPHA_TO_COVERAGE,gl.SAMPLE_COVERAGE];
    const restore=states.filter(k=>gl.isEnabled(k)),mask=gl.getParameter(gl.COLOR_WRITEMASK);
    const cov=gl.getParameter(gl.SAMPLE_COVERAGE_VALUE),inv=gl.getParameter(gl.SAMPLE_COVERAGE_INVERT);
    states.forEach(k=>gl.disable(k));gl.enable(gl.SAMPLE_COVERAGE);gl.colorMask(true,true,true,true);gl.useProgram(p);
    for(const [value,invert] of [[[.5,false],[.25,false]],[[.75,false]],[[.25,true]],[[.5,true],[.75,true]]][q]){
      gl.sampleCoverage(value,invert);gl.drawArrays(gl.TRIANGLES,0,3);
    }
    gl.useProgram(program);gl.colorMask(...mask);gl.sampleCoverage(cov,inv);gl.disable(gl.SAMPLE_COVERAGE);
    restore.forEach(k=>gl.enable(k));if(gl.getError()!==gl.NO_ERROR)throw Error('Erase');
  }
  function picture(name, mode, pass, depth = false) {`
);
patch("  for(let l=0;l<=Math.floor(Math.log2(w));l++){", "  for(let l=0;l<=(name.startsWith('sample')?0:Math.floor(Math.log2(w)));l++){");
patch(
  "picture('blackAgain','all',0,true);pyramid('blackAgainMip');",
  `picture('blackAgain','all',0,true);pyramid('blackAgainMip');
  const n=opaqueDraws.findIndex(d=>d.transmission>0);
  if(n<1)throw Error('No opaque');
  const change=t=>{populated.dispose();populated.texture.type=t;};
  for(const bits of [16,32]){
     if(bits===32)change(T.FloatType);
     for(let q=0;q<4;q++){
       rem=n;isolate=q;
       captureOpaque=()=>{if(rem>0)throw Error('Missing draw');pyramid('sample'+bits+'q'+q+'Mip');};
       picture('scratch','all',0);
       isolate=-1;if(captureOpaque)throw Error('Sample missing');
     }
  }
  change(T.HalfFloatType);captureOpaque=()=>pyramid('sampleEndMip');picture('scratch','all',0);
 `
);
fs.writeFileSync(path.join(WORK, "sample.cjs"), src);
