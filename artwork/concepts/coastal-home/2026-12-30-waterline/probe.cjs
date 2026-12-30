// Compare the independent Pacific position arithmetic on the same shader inputs.
// Run with Node 24 from the site root. Browser routes are private, no serving checkout.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const { chromium } = require(require.resolve("playwright", { paths: [process.cwd()] }));
const { createOcean, oceanWGSL } = require("./ocean.cjs");
async function prepare(dir) {
  const input = (name) => fs.readFileSync(path.join(dir, name));
  const c = JSON.parse(input("ocean.json")),
    { frames } = JSON.parse(input("inputs.json"));
  const src = (name) => import(pathToFileURL(path.resolve("assets/js", name)).href);
  const { oceanFieldGLSL } = await src("home-scene/ocean-spectrum.mjs");
  const { coastalSurfGLSL } = await src("home-scene/coastal-surf-material.mjs");
  const T = await src("three.module.min.js");
  const { moveCamera, views } = require(path.resolve("artwork/concepts/coastal-home/2026-12-30-flight/camera.cjs"));
  const f = frames[1],
    cam = moveCamera(T, new T.PerspectiveCamera(38, f.w / f.h, f.near, f.far), views[0]);
  assert.deepEqual(cam.matrixWorldInverse.elements, f.view);
  const mv = cam.matrixWorldInverse.clone().multiply(new T.Matrix4().fromArray(c.model)).elements;
  const source = createOcean.toString();
  // Take just the byte packing section from the actual flight host.
  const pack = source.slice(source.indexOf("const check ="), source.indexOf("const raw ="));
  const uniforms = Array.from(new Function("cfg", pack + "; return data;")(c));
  uniforms.splice(0, 32, ...mv, ...f.proj);
  uniforms[34] = c.surfEnabled;
  uniforms[35] = c.pacificTime;
  assert.equal(uniforms.length, 172);
  const glsl = `#define texture2D texture
  layout(location=0) in vec3 position;
  uniform mat4 modelMatrix,modelViewMatrix,projectionMatrix;
  uniform float pacificTime;
  ${coastalSurfGLSL}
  ${oceanFieldGLSL}
  out vec4 wave, localPos, eye, coastal;
  void main(){
    vec3 oceanDisplacement,oceanTx,oceanTz; float vertexVariance,vertexSurfWeight;
    oceanField(position.xz,pacificTime,1.1,oceanDisplacement,oceanTx,oceanTz,vertexVariance);
    vec4 vertexSurf=coastalSurfAt((modelMatrix*vec4(position,1.)).xz,vertexSurfWeight);
    wave=vec4(oceanDisplacement,vertexSurfWeight);
    coastal=vertexSurf;
    oceanDisplacement=mix(oceanDisplacement,vec3(0.,vertexSurf.r,0.),vertexSurfWeight);
    localPos=vec4(position+oceanDisplacement,1.);
    eye=modelViewMatrix*localPos;
    gl_Position=projectionMatrix*eye;
  }`;
  const blobs = {};
  for (const k of ["vertices", "line", "atlas"]) blobs[k] = input("ocean-" + k).toString("base64");
  return { c, mv, proj: f.proj, wgsl: oceanWGSL, glsl, uniforms, blobs };
}
async function measure({ c, mv, proj, wgsl, glsl, uniforms, blobs }) {
  const raw = (k) => Uint8Array.fromBase64(blobs[k]);
  const N = raw("vertices").byteLength / 12,
    [lanes, cells] = c.surfSize;
  const g = document.createElement("canvas").getContext("webgl2", { antialias: false });
  const log = {};
  const renderer = g.getParameter(g.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
  const upload = (type, v) => {
    const b = g.createBuffer();
    g.bindBuffer(type, b);
    g.bufferData(type, v, g.STATIC_DRAW);
    return b;
  };
  const line = (i, k, format, w, h, src) => {
    g.activeTexture(g.TEXTURE0 + i);
    g.bindTexture(g.TEXTURE_2D, g.createTexture());
    for (const n of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, n, g.LINEAR);
    for (const n of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, n, g.CLAMP_TO_EDGE);
    g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
    g.texImage2D(g.TEXTURE_2D, 0, format, w, h, 0, src, g.HALF_FLOAT, new Uint16Array(raw(k).buffer));
  };
  line(0, "line", g.R16F, lanes, 1, g.RED);
  line(1, "atlas", g.RGBA16F, cells, lanes, g.RGBA);
  upload(g.ARRAY_BUFFER, raw("vertices"));
  g.enableVertexAttribArray(0);
  g.vertexAttribPointer(0, 3, g.FLOAT, false, 12, 0);
  function captureGL(kind) {
    const bands = kind === "bands",
      count = bands ? 10 : 1;
    const source = bands
      ? glsl
          .replace("void oceanField(", "out vec4 params,partialSum; void oceanField(")
          .replace("tx+=", "if(i==gl_InstanceID){params=vec4(d,a*bandWeight,phase);partialSum=vec4(displacement,1.);} tx+=")
      : glsl;
    const p = g.createProgram();
    for (const [type, code] of [
      [g.VERTEX_SHADER, source],
      [g.FRAGMENT_SHADER, "out vec4 col;void main(){col=vec4(1.);}"],
    ]) {
      const s = g.createShader(type);
      g.shaderSource(s, "#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n" + code);
      g.compileShader(s);
      if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(s));
      g.attachShader(p, s);
    }
    const outputs = bands ? ["params", "partialSum"] : kind === "short" ? ["gl_Position"] : ["wave", "coastal", "localPos", "eye", "gl_Position"];
    g.transformFeedbackVaryings(p, outputs, g.INTERLEAVED_ATTRIBS);
    g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(p));
    g.useProgram(p);
    const at = (k) => g.getUniformLocation(p, k);
    for (const [k, v] of Object.entries({ modelMatrix: c.model, modelViewMatrix: mv, projectionMatrix: proj })) g.uniformMatrix4fv(at(k), false, v);
    for (const k of ["surfSize", "oceanWindTurn"]) g.uniform2fv(at(k), c[k]);
    for (const k of ["oceanWaveA", "oceanWaveB", "surfBounds"]) g.uniform4fv(at(k), c[k]);
    g.uniform1fv(at("oceanWaveScale"), c.oceanWaveScale);
    for (const k of ["pacificTime", "surfEnabled"]) g.uniform1f(at(k), c[k]);
    g.uniform1i(at("oceanWaveCount"), c.oceanWaveCount);
    g.uniform1i(at("surfLine"), 0);
    g.uniform1i(at("surfAtlas"), 1);
    const values = new Uint8Array(N * count * 16 * outputs.length);
    const b = upload(g.TRANSFORM_FEEDBACK_BUFFER, values.byteLength);
    g.bindBufferBase(g.TRANSFORM_FEEDBACK_BUFFER, 0, b);
    function once() {
      g.enable(g.RASTERIZER_DISCARD);
      g.beginTransformFeedback(g.POINTS);
      g.drawArraysInstanced(g.POINTS, 0, N, count);
      g.endTransformFeedback();
      g.getBufferSubData(g.TRANSFORM_FEEDBACK_BUFFER, 0, values);
      if (g.getError() !== g.NO_ERROR) throw Error("WebGL feedback " + kind);
      return values.toBase64();
    }
    const v = once();
    if (v !== once()) throw Error("WebGL repeat " + kind);
    g.bindBufferBase(g.TRANSFORM_FEEDBACK_BUFFER, 0, null);
    g.deleteBuffer(b);
    return v;
  }
  for (const kind of ["short", "main", "bands"]) log["gl-" + kind] = captureGL(kind);
  g.getExtension("WEBGL_lose_context").loseContext();
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: "high-performance" });
  if (!adapter || adapter.info.isFallbackAdapter) throw Error("Hardware required");
  const d = await adapter.requestDevice(),
    q = d.queue,
    B = GPUBufferUsage,
    U = GPUTextureUsage;
  d.pushErrorScope("validation");
  const buf = (v, u) => {
    const b = d.createBuffer({ size: v.byteLength, usage: u | B.COPY_DST });
    q.writeBuffer(b, 0, v);
    return b;
  };
  const tex = (k, w, h, format) => {
    const t = d.createTexture({ size: [w, h], usage: U.TEXTURE_BINDING | U.COPY_DST, format }),
      v = raw(k);
    q.writeTexture({ texture: t }, v, { bytesPerRow: v.length / h }, [w, h]);
    return t.createView();
  };
  const vertex = buf(raw("vertices"), B.VERTEX);
  const entries = [
    { buffer: buf(new Float32Array(uniforms), B.UNIFORM) },
    tex("line", lanes, 1, "r16float"),
    tex("atlas", cells, lanes, "rgba16float"),
    d.createSampler({ minFilter: "linear", magFilter: "linear" }),
  ].map((resource, binding) => ({ resource, binding }));
  for (const [name, fields] of Object.entries({
    wave: "vec4f(wave.displacement,shore.weight),shore.state",
    local: "v,view",
    clip: "view,q",
    bands: "diagnostic0,diagnostic1",
  })) {
    const bands = name === "bands",
      count = bands ? 10 : 1,
      W = 256,
      H = Math.ceil((count * N) / W);
    let header = wgsl.slice(0, wgsl.indexOf("struct Point"));
    if (bands)
      header =
        "var<private> diagnosticID:u32; var<private> diagnostic0:vec4f; var<private> diagnostic1:vec4f;" +
        header.replace("f.tx +=", "if(i==diagnosticID){diagnostic0=vec4f(d,a*weight,phase);diagnostic1=vec4f(f.displacement,1.);} f.tx +=");
    const body = wgsl.slice(wgsl.indexOf("let wave = field"), wgsl.indexOf("return Point"));
    const code =
      header +
      `
      struct R {@builtin(position) pos:vec4f,@location(0) @interpolate(flat) a:vec4f,@location(1) @interpolate(flat) b:vec4f}
      struct Result {@location(0) a:vec4f,@location(1) b:vec4f}
      @vertex fn vs(@location(0) p:vec3f,@builtin(vertex_index) id:u32,@builtin(instance_index) mode:u32)->R {
        ${bands ? "diagnosticID=mode;" : ""}
        ${body}
        let idx=id+mode*${N}u;
        let uv=vec2f(f32(idx%256u),f32(idx/256u));
        let pixel=(uv+.5)*vec2f(2./256.,-2./${H}.)+vec2f(-1.,1.);
        return R(vec4f(pixel,0.,1.),${fields});
      }
      @fragment fn fs(t:R)->Result { return Result(t.a,t.b); }`;
    const module = d.createShaderModule({ code });
    const bad = (await module.getCompilationInfo()).messages.filter((m) => m.type === "error");
    if (bad.length) throw Error(bad.map((m) => m.message).join(";"));
    const outputs = [0, 1].map(() => d.createTexture({ size: [W, H], format: "rgba32float", usage: U.RENDER_ATTACHMENT | U.COPY_SRC }));
    const p = await d.createRenderPipelineAsync({
      layout: "auto",
      vertex: { module, entryPoint: "vs", buffers: [{ arrayStride: 12, attributes: [{ shaderLocation: 0, format: "float32x3", offset: 0 }] }] },
      fragment: { module, entryPoint: "fs", targets: outputs.map(() => ({ format: "rgba32float" })) },
      primitive: { topology: "point-list" },
    });
    const group = d.createBindGroup({ layout: p.getBindGroupLayout(0), entries });
    const dest = d.createBuffer({ size: 32 * W * H, usage: B.COPY_DST | B.MAP_READ });
    async function once() {
      const e = d.createCommandEncoder(),
        pass = e.beginRenderPass({ colorAttachments: outputs.map((t) => ({ view: t.createView(), loadOp: "clear", storeOp: "store" })) });
      pass.setPipeline(p);
      pass.setBindGroup(0, group);
      pass.setVertexBuffer(0, vertex);
      pass.draw(N, count);
      pass.end();
      outputs.forEach((texture, i) => e.copyTextureToBuffer({ texture }, { buffer: dest, offset: i * 16 * W * H, bytesPerRow: 16 * W }, [W, H]));
      q.submit([e.finish()]);
      await dest.mapAsync(GPUMapMode.READ);
      const data = new Uint8Array(dest.getMappedRange()),
        out = new Uint8Array(32 * N * count);
      for (let i = 0; i < 2; i++) out.set(data.subarray(i * 16 * W * H, i * 16 * W * H + 16 * N * count), 16 * N * count * i);
      dest.unmap();
      return out.toBase64();
    }
    const v = await once();
    if (v !== (await once())) throw Error("WGSL repeat " + name);
    log["wg-" + name] = v;
  }
  const error = await d.popErrorScope();
  if (error) throw Error(error.message);
  d.destroy();
  return { renderer, adapter: adapter.info.architecture, log };
}
(async () => {
  const [dir, out] = process.argv.slice(2),
    input = await prepare(dir);
  if (process.argv.includes("--phase")) input.wgsl = require("./phase.cjs").phase(input.wgsl);
  if (process.argv.includes("--sum")) input.wgsl = require("./sum.cjs").sum(input.wgsl);
  if (out === "--check") return console.log(input.glsl.length, input.wgsl.length, input.uniforms.length);
  if (fs.existsSync(out)) throw Error("Choose a new output");
  const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const p = await browser.newPage();
    await p.route("**/*", (r) => r.fulfill({ body: "", contentType: "text/html" }));
    await p.goto("https://localhost/");
    const { log, ...info } = await p.evaluate(measure, input);
    console.log(info);
    fs.mkdirSync(out);
    for (const [key, data] of Object.entries(log)) fs.writeFileSync(path.join(out, key), Buffer.from(data, "base64"));
    fs.writeFileSync(path.join(out, "adapter.json"), JSON.stringify(info));
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
