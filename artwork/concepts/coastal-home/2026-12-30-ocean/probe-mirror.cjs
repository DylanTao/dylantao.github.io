// Optional narrow probe for unexpected repeat differences. Use the native-ocean
// CLI unchanged. No stage values, render order or shader sources are changed.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
let native = fs.readFileSync(path.join(__dirname, "native-ocean.cjs"), "utf8").replaceAll("\r\n", "\n");
function hook(from, to) {
  assert.equal(native.split(from).length, 2, from);
  native = native.replace(from, () => to);
}
function captureDome(cam, s, g, m, o) {
  if (!witness || !o.userData.skyDome || cam.userData.seaClipHeight == null || renderer.getRenderTarget() !== mirror)
    return direct.apply(this, arguments);
  check(!witness.sky, "Extra sky draw");
  const read = (name, w, h) => {
    const rgba = new Float32Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, rgba);
    check(!gl.getError(), "Reading " + name);
    files[i + "-probe-" + name] = Float16Array.from(rgba);
  };
  read("before", witness.w, witness.h);
  const result = direct.apply(this, arguments);
  read("dome", witness.w, witness.h);
  const p = gl.getParameter(gl.CURRENT_PROGRAM),
    programs = (window.mirrorPrograms ??= new Map());
  if (!programs.has(p)) programs.set(p, programs.size);
  const uniforms = {},
    sky = {
      program: programs.get(p),
      uniforms,
      viewport: Array.from(gl.getParameter(gl.VIEWPORT)),
      dither: gl.isEnabled(gl.DITHER),
      blend: gl.isEnabled(gl.BLEND),
      framebuffers: gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING) === gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),
    };
  for (let j = 0; j < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); j++) {
    const { name, size } = gl.getActiveUniform(p, j);
    check(size === 1, "Sky uniform array");
    const v = gl.getUniform(p, gl.getUniformLocation(p, name));
    uniforms[name] = ArrayBuffer.isView(v) ? Array.from(v) : v;
  }
  check(uniforms.atmoMirror === 1 && uniforms.atmoCapture === 0, "Wrong sky program");
  const fb = gl.createFramebuffer(),
    prev = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),
    active = gl.getParameter(gl.ACTIVE_TEXTURE);
  try {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb);
    for (const k of ["atmoSkyView", "atmoTransmittance"]) {
      gl.activeTexture(gl.TEXTURE0 + uniforms[k]);
      const tex = gl.getParameter(gl.TEXTURE_BINDING_2D);
      gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      const { width, height } = m.uniforms[k].value.image;
      read(k.toLowerCase(), width, height);
    }
  } finally {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, prev);
    gl.activeTexture(active);
    gl.deleteFramebuffer(fb);
  }
  witness.sky = sky;
  return result;
}
hook("renderer.renderBufferDirect = direct;", "renderer.renderBufferDirect = " + captureDome.toString() + ";");
hook(
  "const reference=JSON.parse",
  `
 const mismatch=[];
 for(const k of Object.keys(frames[1].mirror.sky.uniforms)){
 if(!require("node:util").isDeepStrictEqual(frames[1].mirror.sky.uniforms[k],frames[6].mirror.sky.uniforms[k]))mismatch.push(k);
 }
 console.log("Program",frames.map(f=>f.mirror.sky.program),"varying uniforms at repeat",mismatch);
 for(const k of ["before","dome","atmoskyview","atmotransmittance"]){
 console.log("Repeat mirror probe",k,assets["1-probe-"+k].hash===assets["6-probe-"+k].hash);
 }
 const reference=JSON.parse`
);
hook('for(const name of ["mirror-depth","mirror-color"', 'for(const name of ["mirror-depth","mirror-color"');
new Function("require", native)(require);
