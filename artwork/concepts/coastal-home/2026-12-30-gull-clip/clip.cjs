const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict"),
  { chromium } = require("playwright");
function stageInputs(p, clip, gull) {
  const read = (d, n) => fs.readFileSync(path.join(d, n), "utf8").replaceAll("\r\n", "\n");
  const f = JSON.parse(read(p, "frames.json")).data[0];
  const draw = f.draws.find((x) => x.id === 166),
    r = JSON.parse(read(gull, "normal/rig.json"))[166];
  const ind = fs.readFileSync(path.join(p, "0-idx166.bin"));
  const input = { rig: r, mv: draw.view, proj: f.projCam, idx: ind.toString("base64"), w: f.w, h: f.h };
  assert(draw.count === 14676 && draw.side === 2 && draw.func === 3 && draw.start === 0 && r.verts === 2494);
  const glsrc = read(clip, "study/gl.cjs").split("const skin=shader(`")[1].split("`);")[0];
  const wgsrc = read(gull, "work/skin.wgsl").split("fn posedNormal")[0];
  input.shortgl = glsrc;
  input.gl = glsrc
    .replace("void main()", "out vec4 sa;out vec4 ss;out vec4 sl;out vec4 sv;void main()")
    .replace("gl_Position=proj*v;", "gl_Position=proj*v;sa=a;ss=s;sl=palette[1]*s;sv=v;");
  input.wg = wgsrc;
  return input;
}
async function run({ rig, mv, proj, idx, w, h, shortgl, gl, wg }) {
  const N = rig.verts,
    W = 64,
    H = 64;
  const bytes = (b) => Uint8Array.fromBase64(b),
    floats = (b) => new Float32Array(bytes(b).buffer);
  const m = floats(rig.matrices),
    attr = floats(rig.attributes);
  const dump = (v) => new Uint8Array(v.buffer).toBase64();
  const log = {};
  const g = document.createElement("canvas").getContext("webgl2", { antialias: false });
  const r = g.getParameter(g.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
  if (!r.includes("NVIDIA")) throw Error("GL adapter");
  log.glRenderer = r;
  const buf = (type, data) => {
    const x = g.createBuffer();
    g.bindBuffer(type, x);
    g.bufferData(type, data, g.STATIC_DRAW);
    return x;
  };
  function getGL(short) {
    const p = g.createProgram();
    for (const [type, src] of [
      [g.VERTEX_SHADER, short ? shortgl : gl],
      [g.FRAGMENT_SHADER, "out vec4 col;void main(){col=vec4(1.);}"],
    ]) {
      const s = g.createShader(type);
      g.shaderSource(s, "#version 300 es\nprecision highp float;\n" + src);
      g.compileShader(s);
      if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(s));
      g.attachShader(p, s);
    }
    const vary = short ? ["gl_Position"] : ["sa", "ss", "sl", "sv", "gl_Position"];
    g.transformFeedbackVaryings(p, vary, g.INTERLEAVED_ATTRIBS);
    g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(p));
    g.useProgram(p);
    for (const [name, v] of [
      ["palette[0]", m],
      ["proj", proj],
      ["mv", mv],
    ])
      g.uniformMatrix4fv(g.getUniformLocation(p, name), false, v);
    const vao = g.createVertexArray();
    g.bindVertexArray(vao);
    buf(g.ARRAY_BUFFER, attr);
    for (let i = 0; i < 3; i++) {
      g.enableVertexAttribArray(i);
      g.vertexAttribPointer(i, i === 0 ? 3 : 4, g.FLOAT, false, 48, i * 16);
    }
    const result = new Float32Array(N * 4 * vary.length);
    const dest = buf(g.TRANSFORM_FEEDBACK_BUFFER, result.byteLength);
    g.bindBufferBase(g.TRANSFORM_FEEDBACK_BUFFER, 0, dest);
    g.enable(g.RASTERIZER_DISCARD);
    g.beginTransformFeedback(g.POINTS);
    g.drawArrays(g.POINTS, 0, N);
    g.endTransformFeedback();
    g.disable(g.RASTERIZER_DISCARD);
    g.getBufferSubData(g.TRANSFORM_FEEDBACK_BUFFER, 0, result);
    g.bindBufferBase(g.TRANSFORM_FEEDBACK_BUFFER, 0, null);
    if (g.getError() !== g.NO_ERROR) throw Error("GL error");
    return dump(result);
  }
  for (const k of [true, false]) {
    const data = getGL(k);
    if (data !== getGL(k)) throw Error("GL repeat");
    log[k ? "shortGL" : "stagesGL"] = data;
  }
  g.getExtension("WEBGL_lose_context").loseContext();
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: "high-performance" });
  if (adapter.info.vendor !== "nvidia") throw Error("adapter");
  const d = await adapter.requestDevice();
  d.pushErrorScope("validation");
  const upload = (data, usage = GPUBufferUsage.STORAGE) => {
    const b = d.createBuffer({ size: data.byteLength, usage: usage | GPUBufferUsage.COPY_DST });
    d.queue.writeBuffer(b, 0, data);
    return b;
  };
  const packet = upload(new Float32Array([...mv, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 1, m.length / 4, 0, -1]));
  const camera = upload(new Float32Array(proj), GPUBufferUsage.UNIFORM);
  const detail = upload(new Float32Array([...m, ...attr]));
  const pre =
    "struct Draw {view:mat4x4f,model:mat4x4f,energy:vec4f}; @group(0) @binding(0) var<storage,read> packet:array<Draw>; @group(0) @binding(1) var<uniform> projection:mat4x4f; @group(0) @binding(2) var<storage,read> detail:array<vec4f>; ";
  async function capture(short) {
    // Two RGBA32F outputs keep each pass within 32 bytes per sample.
    const code =
      pre +
      wg +
      "struct T { @builtin(position) raster:vec4f,@location(0) @interpolate(flat) a:vec4f,@location(1) @interpolate(flat) b:vec4f,}; " +
      "@vertex fn vs(@builtin(vertex_index) vid:u32)->T{let d=packet[0];let xyz=vec3f(0.);let v=d.view*(d.model*vec4f(posed(xyz,vid,d),1.));let q=projection*v; let u=vec2f(f32(vid%64u),f32(vid/64u)); let pixel=vec4f((u+0.5)*vec2f(1./32.,-1./32.)+vec2f(-1.,1.),0.,1.);" +
      (short === "start"
        ? "let offset=u32(d.energy.y)+vid*3u;let a=palette(0u)*detail[offset];let j=vec4u(detail[offset+1u]);let w=detail[offset+2u];var s=vec4f(0.);s+=palette(8u+4u*j.x)*a*w.x;s+=palette(8u+4u*j.y)*a*w.y;s+=palette(8u+4u*j.z)*a*w.z;s+=palette(8u+4u*j.w)*a*w.w;return T(pixel,a,s);"
        : short === "middle"
          ? "return T(pixel,vec4f(posed(xyz,vid,d),1.),v);"
          : "return T(pixel,q,vec4f(q.x,-q.y,(q.z+q.w)*.5,q.w));") +
      "} struct Output{@location(0) a:vec4f, @location(1) b:vec4f}; @fragment fn fs(input:T)->Output{return Output(input.a,input.b);}";
    const mod = d.createShaderModule({ code });
    const info = await mod.getCompilationInfo();
    if (info.messages.length) throw Error(info.messages.map((x) => x.message).join(" "));
    const pipeline = await d.createRenderPipelineAsync({
      layout: "auto",
      vertex: { module: mod, entryPoint: "vs" },
      fragment: { module: mod, entryPoint: "fs", targets: [{ format: "rgba32float" }, { format: "rgba32float" }] },
      primitive: { topology: "point-list" },
    });
    const bg = d.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [packet, camera, detail].map((buffer, binding) => ({ binding, resource: { buffer } })),
    });
    const textures = [0, 1].map(() =>
      d.createTexture({ size: [W, H], format: "rgba32float", usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC })
    );
    const read = d.createBuffer({ size: W * H * 32, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const enc = d.createCommandEncoder();
    const pass = enc.beginRenderPass({ colorAttachments: textures.map((t) => ({ view: t.createView(), loadOp: "clear", storeOp: "store" })) });
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, bg);
    pass.draw(N);
    pass.end();
    textures.forEach((t, i) => enc.copyTextureToBuffer({ texture: t }, { buffer: read, offset: i * W * H * 16, bytesPerRow: W * 16 }, [W, H]));
    d.queue.submit([enc.finish()]);
    await read.mapAsync(GPUMapMode.READ);
    const result = dump(new Float32Array(read.getMappedRange()));
    read.unmap();
    return result;
  }
  for (const k of ["start", "middle", "clip"]) {
    const data = await capture(k);
    if (data !== (await capture(k))) throw Error("WGSL repeat");
    log[k] = data;
  }
  const issue = await d.popErrorScope();
  if (issue) throw Error(issue.message);
  d.destroy();
  return log;
}
module.exports = { stageInputs, run };
if (require.main === module)
  (async () => {
    const [p, clip, gull, out] = process.argv.slice(2);
    const input = stageInputs(p, clip, gull);
    const b = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
    try {
      const page = await b.newPage();
      await page.route("**/*", (r) => r.fulfill({ body: "", contentType: "text/html" }));
      await page.goto("https://localhost/");
      const output = await page.evaluate(run, input);
      fs.mkdirSync(out, { recursive: true });
      const { glRenderer, ...raw } = output;
      console.log(glRenderer);
      for (const [k, v] of Object.entries(raw)) fs.writeFileSync(path.join(out, k + ".bin"), Buffer.from(v, "base64"));
    } finally {
      await b.close();
    }
  })().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
