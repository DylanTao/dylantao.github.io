// Offline diagnostic. Evaluates an analytic shader and vertex attributes only. No light or RGB images.
const fs = require("node:fs"),
  path = require("node:path"),
  { chromium } = require("playwright");
const [cap, targets, out] = process.argv.slice(2);
const f = JSON.parse(fs.readFileSync(path.join(cap, "frames.json"))).data[0];
const mat = f.lateInputs["5"];
const attr = Object.fromEntries(
  [...Object.keys(mat.attributes), "idx"].map((k) => [k, fs.readFileSync(path.join(cap, "0-later5-" + k + ".bin"), "base64")])
);
const dest = JSON.parse(fs.readFileSync(targets));
async function run({ mat, attr, dest, ids }) {
  const gl = document.createElement("canvas").getContext("webgl2", { antialias: false });
  if (!gl.getExtension("EXT_color_buffer_float")) throw Error("no float");
  const renderer = gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
  if (!renderer.includes("NVIDIA")) throw Error(renderer);
  const fb = gl.createFramebuffer(),
    rb = gl.createRenderbuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA32F, 640, 360);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb);
  gl.viewport(0, 0, 640, 360);
  function program(vert, frag) {
    const p = gl.createProgram();
    for (const [type, src] of [
      [gl.VERTEX_SHADER, vert],
      [gl.FRAGMENT_SHADER, frag],
    ]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);
    return p;
  }
  const [vert, frag] = mat.shaders;
  const hash = frag.slice(frag.indexOf("float sheerHash2("), frag.indexOf("// Smooth two-dimensional"));
  const grid = program(
    "#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}",
    "#version 300 es\nprecision highp float;out vec4 result;" +
      hash +
      " void main(){vec2 i=floor(gl_FragCoord.xy);float a=dot(i,vec2(127.1,311.7));result=vec4(sheerHash2(i),a,sin(a),1.);}"
  );
  const probe = program(
    vert,
    frag
      .replace("void main() {", "float probeCloud;void main() {")
      .replace("float coarse =", "probeCloud=cloud;float coarse =")
      .replace(/material\.roughness = max[\s\S]*$/, "gl_FragColor=vec4(sheerCover,probeCloud,fwidth(vSheerFabric.x),geometryRoughness); }")
  );
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  for (let i = 0; i < gl.getProgramParameter(probe, gl.ACTIVE_UNIFORMS); i++) {
    const { name, type } = gl.getActiveUniform(probe, i);
    const loc = gl.getUniformLocation(probe, name),
      v = mat.values[name];
    if (type === gl.FLOAT_MAT4) gl.uniformMatrix4fv(loc, false, v);
    else if (type === gl.FLOAT_MAT3) gl.uniformMatrix3fv(loc, false, v);
    else if (type === gl.FLOAT_VEC4) gl.uniform4fv(loc, v);
    else if (type === gl.FLOAT_VEC2) gl.uniform2fv(loc, v);
    else if (type === gl.FLOAT_VEC3) gl.uniform3fv(loc, v.flat());
    else if (type === gl.FLOAT) gl.uniform1f(loc, v);
    else if (type === gl.SAMPLER_2D) gl.uniform1i(loc, 0);
    else if (type === gl.BOOL) gl.uniform1i(loc, v);
    else throw Error(name);
  }
  for (const [name, data] of Object.entries(attr)) {
    const idx = name === "idx",
      target = idx ? gl.ELEMENT_ARRAY_BUFFER : gl.ARRAY_BUFFER;
    const b = gl.createBuffer();
    gl.bindBuffer(target, b);
    gl.bufferData(target, Uint8Array.fromBase64(data), gl.STATIC_DRAW);
    if (!idx) {
      const i = gl.getAttribLocation(probe, name);
      if (i < 0) throw Error(name);
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, mat.attributes[name], gl.FLOAT, false, 0, 0);
    }
  }
  function read(x, y, w, h) {
    const b = new Float32Array(w * h * 4);
    gl.readPixels(x, y, w, h, gl.RGBA, gl.FLOAT, b);
    return b;
  }
  function render() {
    gl.useProgram(grid);
    gl.bindVertexArray(null);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const noise = read(0, 0, 32, 32);
    gl.useProgram(probe);
    gl.bindVertexArray(vao);
    const rows = new Float32Array(dest.length * 4);
    for (const id of new Set(dest.map(([id]) => id))) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawElements(gl.TRIANGLES, 3, gl.UNSIGNED_INT, id * 12);
      const points = dest.map(([tri, k], i) => ({ tri, x: ids[k] % 640, y: Math.floor(ids[k] / 640), i })).filter((a) => a.tri === id);
      const x = Math.min(...points.map((a) => a.x)),
        y = Math.min(...points.map((a) => a.y)),
        w = Math.max(...points.map((a) => a.x)) - x + 1,
        h = Math.max(...points.map((a) => a.y)) - y + 1;
      const box = read(x, y, w, h);
      for (const a of points) {
        const i = 4 * ((a.y - y) * w + a.x - x);
        rows.set(box.subarray(i, i + 4), a.i * 4);
      }
    }
    if (gl.getError() !== gl.NO_ERROR) throw Error("gl");
    return Object.fromEntries(
      [
        ["noise", noise],
        ["rows", rows],
      ].map(([k, v]) => [k, new Uint8Array(v.buffer).toBase64()])
    );
  }
  const a = render(),
    b = render();
  if (JSON.stringify(a) !== JSON.stringify(b)) throw Error("repeat");
  return a;
}
(async () => {
  const b = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const page = await b.newPage();
    await page.route("**/*", (r) => r.fulfill({ contentType: "text/html", body: "" }));
    await page.goto("https://localhost/");
    const result = await page.evaluate(run, { mat, attr, dest, ids: f.mainAddresses });
    fs.mkdirSync(out, { recursive: true });
    for (const [k, v] of Object.entries(result)) fs.writeFileSync(path.join(out, k + ".bin"), Buffer.from(v, "base64"));
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
