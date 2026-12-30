const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const dir = process.argv[2];
const get = (k) => fs.readFileSync(path.join(dir, "0-" + k + ".bin"), "base64");
const data = JSON.parse(fs.readFileSync(path.join(dir, "frames.json"))).data[0];
const emission = data.draws.find((o) => o.lamp).lamp.radiance;
const masks = JSON.parse(fs.readFileSync(path.join(process.env.WORK, "boolean.json")));
for (const name of ["RGBA16F", "RGBA32F"]) assert(masks.formats[name].ok);
async function resolve({ samples, mask, emission }) {
  const gl = document.createElement("canvas").getContext("webgl2", { antialias: false });
  gl.getExtension("EXT_color_buffer_float");
  const p = gl.createProgram(),
    w = 640,
    h = 360;
  const load = (s) => new Float32Array(Uint8Array.fromBase64(s).buffer);
  for (const [type, text] of [
    [
      gl.VERTEX_SHADER,
      `#version 300 es
 flat out int channel;
 void main(){
  int q=gl_InstanceID%4,k=gl_InstanceID/4;
  vec2 pt=vec2(gl_VertexID==1||gl_VertexID==2||gl_VertexID==4?1.:0.,gl_VertexID==2||gl_VertexID==4||gl_VertexID==5?1.:0.);
  vec2 pos=(vec2(k%640,k/640)+.5*(vec2(q%2,q/2)+pt))/vec2(640.,360.);
  gl_Position=vec4(2.*pos-1.,0.,1.);channel=q;
 }`,
    ],
    [
      gl.FRAGMENT_SHADER,
      `#version 300 es
 precision highp float;precision highp int;
 flat in int channel;
 uniform highp sampler2DArray source;
 uniform highp sampler2D visibility;
 uniform vec3 energy;
 out vec4 colour;
 void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  int bits=int(round(4.*texelFetch(visibility,p,0).a));
  vec4 under=texelFetch(source,ivec3(p,channel),0);
  colour=under+vec4(((bits>>channel)&1)==1?energy:vec3(0.),0.);
 }`,
    ],
  ]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, text);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
  gl.useProgram(p);
  gl.viewport(0, 0, w, h);
  gl.disable(gl.DITHER);
  const tex = (slot, key, id) => {
    gl.activeTexture(gl.TEXTURE0 + slot);
    gl.bindTexture(key, gl.createTexture());
    gl.texParameteri(key, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(key, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.uniform1i(gl.getUniformLocation(p, id), slot);
  };
  tex(0, gl.TEXTURE_2D_ARRAY, "source");
  const layers = new Float32Array(16 * w * h);
  for (const [q, img] of samples.entries()) layers.set(load(img), q * 4 * w * h);
  gl.texImage3D(
    gl.TEXTURE_2D_ARRAY,
    0,
    gl.RGBA32F,
    w,
    h,
    4,
    0,
    gl.RGBA,
    gl.FLOAT,
    layers.map((v) => v * 4)
  );
  tex(1, gl.TEXTURE_2D, "visibility");
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, load(mask));
  const destination = (n) => {
    const a = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, a);
    const rb = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA16F, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error("Framebuffer");
    return a;
  };
  const from = destination(4),
    to = destination(0);
  function draw(e) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, from);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform3fv(gl.getUniformLocation(p, "energy"), e);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, w * h * 4);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, to);
    const a = new Float32Array(4 * w * h);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, a);
    if (gl.getError() !== 0) throw Error("Invalid framebuffer");
    return new Uint8Array(a.buffer).toBase64();
  }
  const control = draw([0, 0, 0]);
  if (control !== draw([0, 0, 0])) throw Error("Control changed");
  return { control, recon: draw(emission), repeat: draw(emission) };
}
(async () => {
  const b = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const p = await b.newPage();
    await p.route("**/*", (r) => r.fulfill({ body: "", contentType: "text/html" }));
    await p.goto("https://localhost/");
    const answer = await p.evaluate(resolve, { samples: [0, 1, 2, 3].map((q) => get("sample32q" + q + "Mip0")), mask: get("membership"), emission });
    for (const [key, img] of Object.entries(answer)) fs.writeFileSync(path.join(dir, "0-" + key + ".bin"), Buffer.from(img, "base64"));
    assert(answer.control === get("blackOpaqueMip0"), "Unlit control mismatch");
    assert(answer.recon === answer.repeat);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
