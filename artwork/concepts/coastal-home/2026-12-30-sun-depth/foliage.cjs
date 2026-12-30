const fs = require("fs"),
  path = require("path");
const { stage } = require("./replay.cjs");
function variants(w) {
  return { both: w };
}
async function run({ w, commands, meta, fields, sources, glsl }) {
  const g = document.createElement("canvas").getContext("webgl2", { antialias: false });
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: "high-performance" });
  if (!adapter || adapter.info.isFallbackAdapter) throw Error("hardware WebGPU");
  const device = await adapter.requestDevice();
  device.pushErrorScope("validation");
  const inputs = await Promise.all(fields.map((k) => fetch("/" + k).then((r) => r.arrayBuffer())));
  const attrs = new Uint32Array(inputs[0]);
  const pr = g.createProgram();
  for (const [type, src] of [
    [g.VERTEX_SHADER, glsl.vertex],
    [g.FRAGMENT_SHADER, glsl.fragment],
  ]) {
    const s = g.createShader(type);
    g.shaderSource(s, src);
    g.compileShader(s);
    if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(s));
    g.attachShader(pr, s);
  }
  g.linkProgram(pr);
  if (!g.getProgramParameter(pr, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(pr));
  g.useProgram(pr);
  const fbo = g.createFramebuffer();
  g.bindFramebuffer(g.FRAMEBUFFER, fbo);
  for (const [attachment, format] of [
    [g.COLOR_ATTACHMENT0, g.RGBA8],
    [g.DEPTH_ATTACHMENT, g.DEPTH_COMPONENT24],
  ]) {
    const rb = g.createRenderbuffer();
    g.bindRenderbuffer(g.RENDERBUFFER, rb);
    g.renderbufferStorage(g.RENDERBUFFER, format, w, w);
    g.framebufferRenderbuffer(g.FRAMEBUFFER, attachment, g.RENDERBUFFER, rb);
  }
  g.viewport(0, 0, w, w);
  g.enable(g.DEPTH_TEST);
  g.depthFunc(g.LEQUAL);
  g.disable(g.CULL_FACE);
  g.clearColor(1, 1, 1, 1);
  g.clearDepth(1);
  g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
  const attr = g.getAttribLocation(pr, "position"),
    uv = g.getAttribLocation(pr, "uv");
  g.enableVertexAttribArray(attr);
  g.enableVertexAttribArray(uv);
  function upload(type, data) {
    const b = g.createBuffer();
    g.bindBuffer(type, b);
    g.bufferData(type, data, g.STATIC_DRAW);
    return b;
  }
  const position = upload(g.ARRAY_BUFFER, inputs[4]),
    coords = upload(g.ARRAY_BUFFER, inputs[3]);
  upload(g.ELEMENT_ARRAY_BUFFER, inputs[5]);
  for (const [i, c] of commands.entries()) {
    const d = meta[i];
    const p = 148 * i;
    g.bindBuffer(g.ARRAY_BUFFER, position);
    g.vertexAttribPointer(attr, 3, g.FLOAT, false, 0, c.position);
    g.bindBuffer(g.ARRAY_BUFFER, coords);
    g.vertexAttribPointer(uv, 2, g.FLOAT, false, 0, 4 * attrs[p + 8]);
    for (const [name, v] of Object.entries({ ...d.uniforms, modelViewMatrix: d.modelView, projectionMatrix: d.projection })) {
      const loc = g.getUniformLocation(pr, name);
      if (v.length === 16) g.uniformMatrix4fv(loc, false, v);
      else if (v.length === 4) g.uniform4fv(loc, v);
      else g.uniform1f(loc, v);
    }
    g.drawElements(g.TRIANGLES, c.count, g.UNSIGNED_INT, 4 * c.firstIndex);
  }
  const ref = new Uint32Array(w * w);
  g.readPixels(0, 0, w, w, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(ref.buffer));
  if (g.getError() !== g.NO_ERROR) throw Error("GL error");
  const buffers = inputs.map((b, i) => {
    const usage = i < 4 ? GPUBufferUsage.STORAGE : i === 4 ? GPUBufferUsage.VERTEX : GPUBufferUsage.INDEX;
    const buf = device.createBuffer({ size: b.byteLength, usage, mappedAtCreation: true });
    new Uint8Array(buf.getMappedRange()).set(new Uint8Array(b));
    buf.unmap();
    return buf;
  });
  const textures = ["rgba8unorm", "r32uint", "depth32float"].map((format, i) =>
    device.createTexture({ size: [w, w], format, usage: GPUTextureUsage.RENDER_ATTACHMENT | (i === 0 ? GPUTextureUsage.COPY_SRC : 0) })
  );
  const dst = device.createBuffer({ size: 4 * w * w, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
  const results = { width: w, covered: ref.reduce((n, z) => n + (z !== 0xffffffff), 0), modes: {} };
  for (const [mode, code] of Object.entries(sources)) {
    const module = device.createShaderModule({ code });
    const p = await device.createRenderPipelineAsync({
      layout: "auto",
      vertex: { module, entryPoint: "vs", buffers: [{ arrayStride: 12, attributes: [{ format: "float32x3", offset: 0, shaderLocation: 0 }] }] },
      depthStencil: { format: "depth32float", depthWriteEnabled: true, depthCompare: "less-equal" },
      fragment: { module, entryPoint: "fs", targets: [{ format: "rgba8unorm" }, { format: "r32uint" }] },
    });
    const group = device.createBindGroup({
      layout: p.getBindGroupLayout(0),
      entries: buffers.slice(0, 4).map((buffer, binding) => ({ binding, resource: { buffer } })),
    });
    const e = device.createCommandEncoder(),
      pass = e.beginRenderPass({
        colorAttachments: textures
          .slice(0, 2)
          .map((t, j) => ({ view: t.createView(), loadOp: "clear", storeOp: j ? "discard" : "store", clearValue: j ? [0, 0, 0, 0] : [1, 1, 1, 1] })),
        depthStencilAttachment: { view: textures[2].createView(), depthClearValue: 1, depthLoadOp: "clear", depthStoreOp: "discard" },
      });
    pass.setPipeline(p);
    pass.setBindGroup(0, group);
    pass.setIndexBuffer(buffers[5], "uint32");
    for (const c of commands) {
      pass.setVertexBuffer(0, buffers[4], c.position);
      pass.drawIndexed(c.count, 1, c.firstIndex, 0, c.firstInstance);
    }
    pass.end();
    e.copyTextureToBuffer({ texture: textures[0] }, { buffer: dst, bytesPerRow: w * 4 }, [w, w]);
    device.queue.submit([e.finish()]);
    await dst.mapAsync(GPUMapMode.READ);
    const values = new Uint32Array(dst.getMappedRange());
    let count = 0,
      max = 0;
    const examples = [];
    for (let i = 0; i < ref.length; i++)
      if (ref[i] !== values[i]) {
        count++;
        max = Math.max(max, Math.abs(ref[i] - values[i]));
        if (examples.length < 10) examples.push([i % w, Math.floor(i / w), values[i] - ref[i]]);
      }
    results.modes[mode] = { count, max, examples };
    dst.unmap();
  }
  const err = await device.popErrorScope();
  if (err) throw Error(err.message);
  device.destroy();
  return results;
}
async function main() {
  const [root, out] = process.argv.slice(2),
    sources = variants(fs.readFileSync(path.join(__dirname, "shadow.wgsl"), "utf8"));
  const check = process.argv.includes("--check"),
    results = [];
  const browser = check
    ? null
    : await require(require.resolve("playwright", { paths: [process.cwd()] })).chromium.launch({
        channel: "chromium",
        args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"],
      });
  try {
    for (const folder of ["large", "aligned"]) {
      const dir = path.join(root, folder);
      const frame = JSON.parse(fs.readFileSync(path.join(dir, "frame0.json")));
      const meta = frame.draws.filter((d) => d.custom === "flora").map((d, i) => ({ ...d, id: i + 1 }));
      if (meta.length !== 32 || meta.some((d) => d.shader !== 2 || d.cull)) throw Error("Unexpected draw");
      const glsl = JSON.parse(fs.readFileSync(path.join(dir, "shaders0.json")))[2];
      const { w, commands, blobs } = stage(dir, { ...frame, draws: meta });
      if (check) continue;
      const fields = Object.keys(blobs),
        page = await browser.newPage();
      await page.route("**/*", (r) => {
        const key = new URL(r.request().url()).pathname.slice(1);
        if (!key) return r.fulfill({ contentType: "text/html", body: "<!doctype html>" });
        if (fields.includes(key)) return r.fulfill({ contentType: "application/octet-stream", body: blobs[key] });
        return r.abort();
      });
      await page.goto("http://127.0.0.1:4179/");
      const result = await page.evaluate(run, { w, commands, meta, fields, sources, glsl });
      results.push(result);
      fs.writeFileSync(out, JSON.stringify(results, null, 2));
      console.log(w, result.covered, Object.fromEntries(Object.entries(result.modes).map(([k, m]) => [k, m.count])));
      if (!result.covered || Object.values(result.modes).some((m) => m.count)) process.exitCode = 1;
      await page.close();
    }
  } finally {
    await browser?.close();
  }
}
if (require.main === module)
  main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = { variants };
