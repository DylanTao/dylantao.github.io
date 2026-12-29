// Depth-only reconstruction from the saved mirror draw lists. Adapted from
// 2026-12-29-mirror-geometry/replay.cjs. This is an image comparison, not a timer.
const { chromium } = require("playwright");
const fs = require("node:fs");
const { join, resolve } = require("node:path");
const assert = require("node:assert/strict");
const loadInputs = require("./inputs.cjs");
const root = resolve(process.env.SITE_ROOT || ".");
const input = resolve(process.env.CAPTURES);
const out = resolve(process.env.OUT);
const [api, variant, order = "forward"] = process.argv.slice(2);
assert(["gl", "gpu"].includes(api));
assert(["control", "wind", "split", "both"].includes(variant));
assert(["forward", "reverse"].includes(order));
const name = order + "-" + api + "-" + variant;
fs.mkdirSync(out, { recursive: true });
const log = join(out, name + ".json");
assert(!fs.existsSync(log));
const cases = [
  ["posed", 0],
  ["posed", 2],
  ["posed", 7],
  ["other", 0],
  ["other", 16],
];
if (order === "reverse") cases.reverse();

async function run() {
  const { annotate, shader, hash } = await loadInputs(root);
  const args = ["--use-angle=d3d11"];
  if (process.env.NVIDIA_LUID) args.push("--use-adapter-luid=" + process.env.NVIDIA_LUID);
  const b = await chromium.launch({ channel: "chromium", args });
  try {
    const p = await b.newPage();
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 300));
    });
    // No served site or network needed. All data comes from the two local capture folders.
    const origin = "http://127.0.0.1:4179";
    let raw;
    await p.route("**/*", (r) => {
      const url = r.request().url();
      if (url === origin + "/") return r.fulfill({ contentType: "text/html", body: "<!doctype html><title>Mirror depth</title>" });
      if (url === origin + "/frame.json") return r.fulfill({ contentType: "application/json", body: raw });
      return r.abort();
    });
    const rows = [];
    for (const [folder, i] of cases) {
      const captures = join(input, folder, "captures");
      const ids = folder === "posed" ? [0, 2, 7] : [0, 16];
      const meta = JSON.parse(fs.readFileSync(join(captures, "frames.json"))).data[ids.indexOf(i)];
      assert.equal(meta.w, 384);
      assert.equal(meta.h, 384);
      assert(/nvidia/i.test(meta.backend));
      const original = fs.readFileSync(join(captures, i + ".json"));
      const frame = JSON.parse(original);
      annotate(frame, i === 0 ? 0 : 27);
      frame.inverse = meta.back;
      raw = JSON.stringify(frame);
      await p.goto(origin + "/");
      const { bytes, ...row } = await p.evaluate(replay, { api, i, variant, wind: shader });
      assert(!row.errors.length, JSON.stringify(row.errors));
      assert.equal(row.submitted, row.source);
      const dst = join(out, [name, folder, i].join("-") + ".bin");
      fs.writeFileSync(dst, Buffer.from(bytes, "base64"), { flag: "wx" });
      console.log(name, folder, i, row.draws, row.submitted, row.plants, row.device);
      rows.push({ ...row, folder, sha256: hash(original) });
    }
    assert.deepEqual(errors, []);
    fs.writeFileSync(log, JSON.stringify(rows, null, 2), { flag: "wx" });
  } finally {
    await b.close();
  }
}
async function replay({ api, i, variant, wind }) {
  const frame = await (await fetch("/frame.json")).json();
  const active = variant === "wind" || variant === "both";
  const split = variant === "split" || variant === "both";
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
  const positions = new Float32Array((np / 3) * 4),
    indices = new Uint32Array(ne);
  for (const g of geometries) {
    const u = g.flora && decode(g.flora.weight, Float32Array);
    if (u) check(u.length * 3 === g.xyz.length, "wrong uv count");
    for (let j = 0; j < g.xyz.length / 3; j++) {
      const dst = 4 * (j + g.start);
      positions[dst] = g.xyz[3 * j];
      positions[dst + 1] = g.xyz[3 * j + 1];
      positions[dst + 2] = g.xyz[3 * j + 2];
      if (u) positions[dst + 3] = u[j];
    }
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
  // Four extra mat4 slots keep the draw block 256-byte aligned.
  const block = 28 * 64;
  let plants = 0;
  const transforms = new Float32Array((block * draws.length) / 4);
  let submitted = 0;
  for (const [k, d] of draws.entries()) {
    check(d.instances <= 24 && d.func === 3 && d.test && !d.negative, "unhandled draw");
    const local = d.matrices ? decode(d.matrices, Float32Array) : identity;
    d.offset = k * block;
    for (let j = 0; j < d.instances; j++) {
      const view = mul(d.transform, local.slice(16 * j, 16 * j + 16));
      const clip = mul(frame.projection, view);
      transforms.set(split ? view : clip, d.offset / 4 + 16 * j);
      if (geometries[d.geometry].flora) {
        // The delivered flora is already in world space. Refuse to use raw
        // positions for wind if a different capture gives it a local frame.
        check(d.instances === 1 && mul(frame.inverse, clip).every((v, r) => Math.abs(v - identity[r]) < 1e-7), "nonidentity plant transform");
      }
    }
    const g = geometries[d.geometry];
    const extra = d.offset / 4 + 24 * 16;
    transforms.set(frame.projection, extra);
    if (g.flora) {
      plants++;
      if (active) transforms.set(g.flora.profile, extra + 16);
    }
    transforms.set(wind.state, extra + 20);
    transforms[extra + 24] = wind.clock;
    d.indexed = !!g.elements;
    d.first = (d.indexed ? g.base : g.start) + d.start;
    d.key = [d.side, d.write, d.polygon].join("/");
    submitted += (d.instances * d.count) / 3;
  }
  check(
    frame.draws.every((d) => !d.flags.includes("other") || (!d.dt && !d.write)),
    "missing depth"
  );
  check(plants === (i === 0 ? 0 : 27), "unexpected plant draw count");
  let draw, read, device, done;
  if (api === "gl") {
    const gl = document.createElement("canvas").getContext("webgl2", { antialias: false, powerPreference: "high-performance" });
    device = gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
    check(/nvidia/i.test(device), "Unexpected adapter " + device);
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
    const source = wind.glsl
      .replace("uniform vec4 coastWindState;", "")
      .replace("uniform float coastWindClock;", "")
      .replace("uniform vec4 floraSway;", "");
    stage(
      gl.VERTEX_SHADER,
      `
      layout(location=0) in vec4 p;
      layout(std140) uniform Draw {
        mat4 transform[24];
        mat4 projection;
        vec4 floraSway;
        vec4 coastWindState;
        float coastWindClock;
      };
      ${source}
      void main(){
        vec3 pos=p.xyz;
        if(floraSway.y>0.) pos+=p.w*p.w*floraSwayWorld(pos);
        vec4 v=transform[gl_InstanceID]*vec4(pos,1.);
        gl_Position=${split ? "projection*v" : "v"};
      }`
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
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.clearColor(1, 0, 0, 1);
    gl.viewport(0, 0, w, h);
    draw = () => {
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
    };
    read = async (full = false) => {
      const data = new Float32Array(full ? w * h : 1);
      gl.readPixels(0, 0, full ? w : 1, full ? h : 1, gl.RED, gl.FLOAT, data);
      check(gl.getError() === 0, "GL error");
      return data;
    };
    done = () => gl.getExtension("WEBGL_lose_context").loseContext();
  } else {
    const adapter = await navigator.gpu.requestAdapter({ powerPreference: "high-performance" });
    check(adapter, "no adapter");
    device = adapter.info.vendor + " " + adapter.info.architecture;
    check(/nvidia/i.test(device), "Unexpected adapter " + device);
    const gpu = await adapter.requestDevice();
    gpu.onuncapturederror = (e) => errors.push(e.error.message);
    gpu.pushErrorScope("validation");
    const target = gpu.createTexture({
      size: [w, h],
      format: "r32float",
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
    });
    const z = gpu.createTexture({ size: [w, h], format: "depth24plus", usage: GPUTextureUsage.RENDER_ATTACHMENT });
    const passInfo = {
      colorAttachments: [{ view: target.createView(), clearValue: [1, 0, 0, 1], loadOp: "clear", storeOp: "store" }],
      depthStencilAttachment: { view: z.createView(), depthLoadOp: "clear", depthClearValue: 1, depthStoreOp: "store" },
    };
    const shader = gpu.createShaderModule({
      code:
        wind.wgsl +
        `
      struct Draw {transform:array<mat4x4f,24>, projection:mat4x4f, plant:vec4f, wind:vec4f, clock:f32}
      @group(0) @binding(0) var<uniform> d:Draw;
      @vertex fn vs(@location(0) p:vec4f,@builtin(instance_index) i:u32)->@builtin(position) vec4f{
        var pos=p.xyz;
        if(d.plant.y>0.) { pos+=p.w*p.w*sway(pos,d.plant,d.wind,d.clock); }
        let v=d.transform[i]*vec4f(pos,1.);
        let c=${split ? "d.projection*v" : "v"};
        return vec4f(c.xy,0.5*(c.z+c.w),c.w);
      }
      @fragment fn fs(@builtin(position) p:vec4f)->@location(0) f32{return clamp(p.z,0.,1.);}
   `,
    });
    const info = await shader.getCompilationInfo();
    for (const message of info.messages) check(message.type !== "error", message.message);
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
              buffers: [{ arrayStride: 16, attributes: [{ format: "float32x4", shaderLocation: 0, offset: 0 }] }],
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
    draw = () => {
      const encoder = gpu.createCommandEncoder();
      const pass = encoder.beginRenderPass(passInfo);
      encode(pass);
      pass.end();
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
    done = async () => {
      const error = await gpu.popErrorScope();
      gpu.destroy();
      check(!error, error?.message);
    };
  }
  draw();
  const depth = await read(true);
  const invalid = depth.filter((v) => !(v >= 0 && v <= 1));
  check(
    !invalid.length && depth.some((v) => v < 0.99998),
    "bad depth at " + i + " invalid pixels " + invalid.length + " samples " + invalid.slice(0, 10)
  );
  await done();
  return {
    device,
    errors,
    i,
    draws: draws.length,
    source: frame.triangles,
    submitted,
    plants,
    bufferBytes: positions.byteLength + indices.byteLength + transforms.byteLength,
    bytes: new Uint8Array(depth.buffer).toBase64(),
  };
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
