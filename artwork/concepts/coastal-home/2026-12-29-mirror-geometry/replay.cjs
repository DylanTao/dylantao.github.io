// Replay the reflection's triangle submissions. The color attachment records
// the winning fragment's depth so the two APIs can use the same comparison.
const { chromium } = require("playwright");
const { readFileSync, writeFileSync, existsSync } = require("node:fs");
const { join } = require("node:path");
const assert = require("node:assert/strict");
const [api, folder, name] = process.argv.slice(2);
assert(["gl", "gpu", "bundle", "premap"].includes(api));
assert(["posed", "other"].includes(folder));
const out = join(process.env.OUT, folder, "captures");
const log = join(out, name + ".json");
assert(!existsSync(log));
const frames = folder === "posed" ? [0, 2, 7] : [0, 16];
async function run() {
  const b = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const p = await b.newPage();
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 180));
    });
    await p.route("http://127.0.0.1:8080/lab/**", (r) => {
      const file = new URL(r.request().url()).pathname.split("/").at(-1);
      return file
        ? r.fulfill({ contentType: "application/json", body: readFileSync(join(out, file)) })
        : r.fulfill({ contentType: "text/html", body: "<!doctype html><title>Depth test</title>" });
    });
    const rows = [];
    for (const i of frames) {
      await p.goto("http://127.0.0.1:8080/lab/");
      const { bytes, ...row } = await p.evaluate(benchmark, { api, i });
      assert(!row.errors.length, JSON.stringify(row.errors));
      assert(/nvidia/i.test(row.device), row.device);
      assert.equal(row.submitted, row.source);
      writeFileSync(join(out, name + "-" + i + ".bin"), Buffer.from(bytes, "base64"));
      console.log(name, i, row.draws, row.submitted, row.startup, row.wall, row.gpu);
      rows.push(row);
    }
    assert.deepEqual(errors, []);
    writeFileSync(log, JSON.stringify(rows, null, 2));
  } finally {
    await b.close();
  }
}
async function benchmark({ api, i }) {
  const frame = await (await fetch(i + ".json")).json();
  const { w, h } = frame;
  const errors = [];
  const check = (v, m) => {
    if (!v) throw Error(m);
  };
  const decode = (s, Type) => new Type(Uint8Array.fromBase64(s).buffer);
  const geometries = frame.arrays;
  let np = 0,
    ne = 0;
  for (const g of geometries) {
    g.xyz = decode(g.positions, Float32Array);
    g.elements = g.index && decode(g.index, Uint32Array);
    g.start = np / 3;
    g.base = ne;
    np += g.xyz.length;
    ne += g.elements?.length || 0;
  }
  const positions = new Float32Array(np),
    indices = new Uint32Array(ne);
  for (const g of geometries) {
    positions.set(g.xyz, g.start * 3);
    if (g.elements) for (let k = 0; k < g.elements.length; k++) indices[g.base + k] = g.start + g.elements[k];
  }
  // Preserve the draw order and each instance. Both passes reuse the same
  // packed buffers. A dynamic offset selects a block of 24 matrices per draw.
  const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  function mul(a, b) {
    const dst = [];
    for (let col = 0; col < 4; col++)
      for (let r = 0; r < 4; r++) {
        let v = 0;
        for (let k = 0; k < 4; k++) v += a[4 * k + r] * b[4 * col + k];
        dst.push(v);
      }
    return dst;
  }
  const draws = frame.draws.filter((d) => !d.flags.includes("other"));
  const block = 24 * 64;
  const transforms = new Float32Array((block * draws.length) / 4);
  let submitted = 0;
  for (const [k, d] of draws.entries()) {
    check(d.instances <= 24 && d.func === 3 && d.test && !d.negative, "unhandled draw");
    const local = d.matrices ? decode(d.matrices, Float32Array) : identity;
    d.offset = k * block;
    for (let j = 0; j < d.instances; j++) {
      const clip = mul(frame.projection, mul(d.transform, local.slice(16 * j, 16 * j + 16)));
      // Diagnostic only. Round once after combining rows instead of
      // subtracting two almost equal vertex coordinates near the water.
      if (api === "premap") for (let z = 2; z < 16; z += 4) clip[z] = (clip[z] + clip[z + 1]) / 2;
      transforms.set(clip, d.offset / 4 + 16 * j);
    }
    const g = geometries[d.geometry];
    d.indexed = !!g.elements;
    d.first = (d.indexed ? g.base : g.start) + d.start;
    d.key = [d.side, d.write, d.polygon].join("/");
    submitted += (d.instances * d.count) / 3;
  }
  check(
    frame.draws.every((d) => !d.flags.includes("other") || (!d.dt && !d.write)),
    "missing depth"
  );
  const start = performance.now();
  let draw, read, timer, device, done;
  if (api === "gl") {
    const gl = document.createElement("canvas").getContext("webgl2", { antialias: false });
    device = gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
    const ext = gl.getExtension("EXT_disjoint_timer_query_webgl2");
    check(gl.getExtension("EXT_color_buffer_float"), "float storage");
    gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
    for (const [format, slot] of [
      [gl.R32F, gl.COLOR_ATTACHMENT0],
      [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT],
    ]) {
      const r = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, r);
      gl.renderbufferStorage(gl.RENDERBUFFER, format, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, slot, gl.RENDERBUFFER, r);
    }
    check(gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE, "target");
    const program = gl.createProgram();
    const stage = (type, src) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, "#version 300 es\nprecision highp float;\n" + src);
      gl.compileShader(shader);
      check(gl.getShaderParameter(shader, gl.COMPILE_STATUS), gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    };
    stage(
      gl.VERTEX_SHADER,
      "layout(location=0) in vec3 p; layout(std140) uniform Draw {mat4 transform[24];}; void main(){gl_Position=transform[gl_InstanceID]*vec4(p,1.);}"
    );
    // The diagnostic float color channel is unbounded. Match a normalized
    // depth attachment at the near plane in both diagnostic shaders.
    stage(gl.FRAGMENT_SHADER, "out float depth; void main(){depth=clamp(gl_FragCoord.z,0.,1.);}");
    gl.linkProgram(program);
    check(gl.getProgramParameter(program, gl.LINK_STATUS), gl.getProgramInfoLog(program));
    gl.useProgram(program);
    function buffer(target, data) {
      const buf = gl.createBuffer();
      gl.bindBuffer(target, buf);
      gl.bufferData(target, data, gl.STATIC_DRAW);
      return buf;
    }
    buffer(gl.ARRAY_BUFFER, positions);
    buffer(gl.ELEMENT_ARRAY_BUFFER, indices);
    const u = buffer(gl.UNIFORM_BUFFER, transforms);
    gl.uniformBlockBinding(program, gl.getUniformBlockIndex(program, "Draw"), 0);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.clearColor(1, 0, 0, 1);
    gl.viewport(0, 0, w, h);
    const q = ext && gl.createQuery();
    draw = (measure) => {
      if (measure && ext) gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
      gl.depthMask(true);
      gl.colorMask(true, true, true, true);
      gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
      let last = "";
      for (const d of draws) {
        if (last !== d.key) {
          last = d.key;
          if (d.side === 2) gl.disable(gl.CULL_FACE);
          else {
            gl.enable(gl.CULL_FACE);
            gl.cullFace(d.side ? gl.FRONT : gl.BACK);
          }
          gl.colorMask(d.write, d.write, d.write, d.write);
          gl.depthMask(d.write);
          if (d.polygon) {
            gl.enable(gl.POLYGON_OFFSET_FILL);
            gl.polygonOffset(...d.polygon);
          } else gl.disable(gl.POLYGON_OFFSET_FILL);
        }
        gl.bindBufferRange(gl.UNIFORM_BUFFER, 0, u, d.offset, block);
        if (d.indexed) gl.drawElementsInstanced(gl.TRIANGLES, d.count, gl.UNSIGNED_INT, 4 * d.first, d.instances);
        else gl.drawArraysInstanced(gl.TRIANGLES, d.first, d.count, d.instances);
      }
      if (measure && ext) gl.endQuery(ext.TIME_ELAPSED_EXT);
    };
    read = async (full = false) => {
      const data = new Float32Array(full ? w * h : 1);
      gl.readPixels(0, 0, full ? w : 1, full ? h : 1, gl.RED, gl.FLOAT, data);
      check(gl.getError() === 0, "GL error");
      return data;
    };
    timer =
      ext &&
      async function () {
        while (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) await new Promise((resolve) => setTimeout(resolve, 1));
        check(!gl.getParameter(ext.GPU_DISJOINT_EXT), "disjoint");
        return gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
      };
    done = () => gl.getExtension("WEBGL_lose_context").loseContext();
  } else {
    const adapter = await navigator.gpu.requestAdapter({ powerPreference: "high-performance" });
    check(adapter, "no adapter");
    device = adapter.info.vendor + " " + adapter.info.architecture;
    const stamp = adapter.features.has("timestamp-query");
    const gpu = await adapter.requestDevice({ requiredFeatures: stamp ? ["timestamp-query"] : [] });
    gpu.onuncapturederror = (e) => errors.push(e.error.message);
    gpu.pushErrorScope("validation");
    const target = gpu.createTexture({ size: [w, h], format: "r32float", usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
    const z = gpu.createTexture({ size: [w, h], format: "depth24plus", usage: GPUTextureUsage.RENDER_ATTACHMENT });
    const passInfo = {
      colorAttachments: [{ view: target.createView(), clearValue: [1, 0, 0, 1], loadOp: "clear", storeOp: "store" }],
      depthStencilAttachment: { view: z.createView(), depthLoadOp: "clear", depthClearValue: 1, depthStoreOp: "store" },
    };
    const shader = gpu.createShaderModule({
      code: `
      @group(0) @binding(0) var<uniform> transform: array<mat4x4f,24>;
      @vertex fn vs(@location(0) p:vec3f,@builtin(instance_index) i:u32)->@builtin(position) vec4f{
        let v=transform[i]*vec4f(p,1.);
        return ${api === "premap" ? "v" : "vec4f(v.xy,0.5*(v.z+v.w),v.w)"};
      }
      @fragment fn fs(@builtin(position) p:vec4f)->@location(0) f32{return clamp(p.z,0.,1.);}
   `,
    });
    function buffer(usage, data) {
      const buf = gpu.createBuffer({ size: data.byteLength, usage, mappedAtCreation: true });
      new Uint8Array(buf.getMappedRange()).set(new Uint8Array(data.buffer));
      buf.unmap();
      return buf;
    }
    const pos = buffer(GPUBufferUsage.VERTEX, positions),
      idx = buffer(GPUBufferUsage.INDEX, indices),
      uniform = buffer(GPUBufferUsage.UNIFORM, transforms);
    const group = gpu.createBindGroupLayout({
      entries: [{ binding: 0, visibility: GPUShaderStage.VERTEX, buffer: { type: "uniform", hasDynamicOffset: true, minBindingSize: block } }],
    });
    const bind = gpu.createBindGroup({ layout: group, entries: [{ binding: 0, resource: { buffer: uniform, size: block } }] });
    const layout = gpu.createPipelineLayout({ bindGroupLayouts: [group] });
    const pipelines = new Map();
    for (const d of draws) {
      if (!pipelines.has(d.key))
        pipelines.set(
          d.key,
          gpu.createRenderPipeline({
            layout,
            vertex: {
              module: shader,
              entryPoint: "vs",
              buffers: [{ arrayStride: 12, attributes: [{ format: "float32x3", shaderLocation: 0, offset: 0 }] }],
            },
            fragment: { module: shader, entryPoint: "fs", targets: [{ format: "r32float", writeMask: d.write ? GPUColorWrite.ALL : 0 }] },
            primitive: { cullMode: ["back", "front", "none"][d.side] },
            depthStencil: {
              format: "depth24plus",
              depthWriteEnabled: d.write,
              depthCompare: "less-equal",
              depthBiasSlopeScale: d.polygon?.[0] || 0,
              depthBias: d.polygon?.[1] || 0,
            },
          })
        );
      d.pipe = pipelines.get(d.key);
    }
    const copyBuffer = (size) => gpu.createBuffer({ size, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
    const pixels = copyBuffer(w * h * 4);
    const queries = stamp && gpu.createQuerySet({ type: "timestamp", count: 2 });
    const resolved = stamp && gpu.createBuffer({ size: 16, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC });
    const times = stamp && copyBuffer(16);
    const timed = { ...passInfo, timestampWrites: { querySet: queries, beginningOfPassWriteIndex: 0, endOfPassWriteIndex: 1 } };
    const offset = new Uint32Array(1);
    function encode(pass) {
      pass.setVertexBuffer(0, pos);
      pass.setIndexBuffer(idx, "uint32");
      let last;
      for (const d of draws) {
        if (d.pipe !== last) pass.setPipeline((last = d.pipe));
        offset[0] = d.offset;
        pass.setBindGroup(0, bind, offset, 0, 1);
        if (d.indexed) pass.drawIndexed(d.count, d.instances, d.first);
        else pass.draw(d.count, d.instances, d.first);
      }
    }
    let saved;
    if (api === "bundle") {
      const recorder = gpu.createRenderBundleEncoder({ colorFormats: ["r32float"], depthStencilFormat: "depth24plus" });
      encode(recorder);
      saved = recorder.finish();
    }
    draw = (measure) => {
      const encoder = gpu.createCommandEncoder();
      const pass = encoder.beginRenderPass(measure && stamp ? timed : passInfo);
      if (saved) pass.executeBundles([saved]);
      else encode(pass);
      pass.end();
      if (measure && stamp) {
        encoder.resolveQuerySet(queries, 0, 2, resolved, 0);
        encoder.copyBufferToBuffer(resolved, 0, times, 0, 16);
      }
      gpu.queue.submit([encoder.finish()]);
    };
    read = async (full = false) => {
      const encoder = gpu.createCommandEncoder();
      encoder.copyTextureToBuffer({ texture: target }, { buffer: pixels, bytesPerRow: w * 4 }, [full ? w : 1, full ? h : 1]);
      gpu.queue.submit([encoder.finish()]);
      await pixels.mapAsync(GPUMapMode.READ, 0, full ? w * h * 4 : 4);
      const src = new Float32Array(pixels.getMappedRange(0, full ? w * h * 4 : 4));
      const result = new Float32Array(src.length);
      if (full) for (let y = 0; y < h; y++) result.set(src.subarray(y * w, (y + 1) * w), (h - 1 - y) * w);
      else result[0] = src[0];
      pixels.unmap();
      return result;
    };
    timer =
      stamp &&
      async function () {
        await times.mapAsync(GPUMapMode.READ);
        const a = new BigUint64Array(times.getMappedRange());
        const ms = Number(a[1] - a[0]) / 1e6;
        times.unmap();
        return ms;
      };
    done = async () => {
      const error = await gpu.popErrorScope();
      gpu.destroy();
      check(!error, error?.message);
    };
  }
  draw(false);
  await read();
  const startup = performance.now() - start;
  const wall = [],
    gpu = [];
  for (let j = 0; j < 6; j++) draw(false);
  await read();
  for (let j = 0; j < 20; j++) {
    const t = performance.now();
    for (let k = 0; k < 4; k++) draw(false);
    await read();
    wall.push((performance.now() - t) / 4);
  }
  if (timer)
    for (let j = 0; j < 20; j++) {
      draw(true);
      await read();
      gpu.push(await timer());
    }
  draw(false);
  const depth = await read(true);
  const invalid = depth.filter((v) => !(v >= 0 && v <= 1));
  check(
    !invalid.length && depth.some((v) => v < 0.99998),
    "bad depth at " + i + " invalid pixels " + invalid.length + " samples " + invalid.slice(0, 10)
  );
  await done();
  const stats = (a) => {
    const sorted = a.slice().sort((a, b) => a - b);
    return a.length ? [(sorted[9] + sorted[10]) / 2, sorted[18]] : null;
  };
  return {
    device,
    errors,
    i,
    draws: draws.length,
    source: frame.triangles,
    submitted,
    startup,
    wall: stats(wall),
    gpu: stats(gpu),
    wallSamples: wall,
    gpuSamples: gpu,
    bufferBytes: positions.byteLength + indices.byteLength + transforms.byteLength,
    bytes: new Uint8Array(depth.buffer).toBase64(),
  };
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
