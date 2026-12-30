const fs = require("node:fs"),
  path = require("node:path"),
  { chromium } = require("playwright");
const { pathToFileURL } = require("node:url");
async function isolated({ frag, mips, fields, count, view, projection }) {
  const gl = document.createElement("canvas").getContext("webgl2");
  gl.getExtension("EXT_color_buffer_float");
  gl.getExtension("OES_texture_float_linear");
  const shader = (type, src) => {
    const obj = gl.createShader(type);
    gl.shaderSource(obj, src);
    gl.compileShader(obj);
    if (!gl.getShaderParameter(obj, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(obj));
    return obj;
  };
  const p = gl.createProgram();
  gl.attachShader(p, shader(gl.VERTEX_SHADER, "#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}"));
  gl.attachShader(p, shader(gl.FRAGMENT_SHADER, frag));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
  gl.useProgram(p);
  const tex = () => gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  tex();
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, count, 1, 0, gl.RGBA, gl.FLOAT, null);
  const dst = gl.getParameter(gl.TEXTURE_BINDING_2D);
  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, dst, 0);
  const loc = (name) => gl.getUniformLocation(p, name);
  const decode = (s) => new Float32Array(Uint8Array.fromBase64(s).buffer);
  gl.activeTexture(gl.TEXTURE0);
  tex();
  for (let l = 0; l < mips.length; l++)
    gl.texImage2D(gl.TEXTURE_2D, l, gl.RGBA16F, 640 >> l, Math.max(1, 360 >> l), 0, gl.RGBA, gl.FLOAT, decode(mips[l]));
  const param = (k, v) => gl.texParameteri(gl.TEXTURE_2D, k, v);
  param(gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  param(gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  param(gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  param(gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniform1i(loc("transmissionSamplerMap"), 0);
  gl.uniform2f(loc("transmissionSamplerSize"), 640, 360);
  gl.uniformMatrix4fv(loc("projectionMatrix"), false, projection);
  gl.uniformMatrix4fv(loc("V"), false, view);
  gl.activeTexture(gl.TEXTURE1);
  tex();
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 7, count, 0, gl.RGBA, gl.FLOAT, decode(fields));
  param(gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  param(gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.uniform1i(loc("data"), 1);
  gl.viewport(0, 0, count, 1);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  const result = new Float32Array(4 * count);
  gl.readPixels(0, 0, count, 1, gl.RGBA, gl.FLOAT, result);
  const error = gl.getError();
  if (error) throw Error(error);
  return new Uint8Array(result.buffer).toBase64();
}
(async () => {
  const { ShaderChunk: C } = await import(pathToFileURL(path.resolve("assets/js/three.module.min.js")));
  const brdf = C.lights_physical_pars_fragment.match(/vec2 DFGApprox[^}]*}|vec3 EnvironmentBRDF[^}]*}/g).join("\n");
  const frag = [
    "#version 300 es",
    "precision highp float;precision highp int;precision highp sampler2D;",
    "#define USE_TRANSMISSION",
    "#define saturate(a) clamp(a,0.,1.)",
    "#define varying in",
    brdf,
    C.transmission_pars_fragment,
    "uniform sampler2D data; uniform mat4 V; out vec4 result;",
    "vec4 field(int i){return texelFetch(data,ivec2(i,int(gl_FragCoord.x)),0);}",
    "void main(){vec4 p=field(0),n=field(1),v=field(2),s=field(3),a=field(4),c=field(5),b=field(6);mat4 M=mat4(1.);M[0].x=s.x;M[1].y=s.y;M[2].z=s.z;result=getIBLVolumeRefraction(n.xyz,v.xyz,n.w,c.rgb,b.rgb,b.w,p.xyz,M,V,projectionMatrix,0.,v.w,s.w,a.xyz,a.w<0.?uintBitsToFloat(0x7f800000u):a.w);}",
  ].join("\n");
  const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const page = await browser.newPage();
    for (const root of process.argv.slice(2)) {
      const frame = JSON.parse(fs.readFileSync(path.join(root, "frames.json"))).data[0];
      const file = (k) => path.join(root, "0-" + k + ".bin");
      const count = frame.records,
        raw = fs.readFileSync(file("fields")),
        payload = Buffer.alloc(count * 112);
      for (let j = 0; j < count; j++) raw.copy(payload, j * 112, j * 160 + 16, j * 160 + 128);
      const mips = Array.from({ length: 10 }, (_, k) => fs.readFileSync(file("bothMip" + k)).toString("base64"));
      const result = await page.evaluate(isolated, {
        frag,
        fields: payload.toString("base64"),
        count,
        mips,
        view: frame.matrix,
        projection: frame.projCam,
      });
      fs.writeFileSync(file("isolated"), Buffer.from(result, "base64"));
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
