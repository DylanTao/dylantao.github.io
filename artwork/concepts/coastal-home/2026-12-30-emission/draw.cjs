const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict"),
  { chromium } = require("playwright");
const root = process.argv[2];
const file = (k) => path.join(root, "0-" + k + ".bin");
const read = (p, n) => fs.readFileSync(path.join(p, n), "utf8").replaceAll("\r\n", "\n");
const rear = process.argv.includes("--rear");
let code = read(__dirname, "radiance.wgsl");
const mip = read(process.env.OLD, "mip.wgsl");
if (rear) {
  const glass = read(process.env.OLD, "glass.wgsl");
  const filter = glass.slice(glass.indexOf("fn bicubic"), glass.indexOf("@compute"));
  const optics = glass
    .slice(glass.indexOf("let lod="), glass.indexOf("let coverage="))
    .replaceAll("a.spec", "item.spec")
    .replaceAll("a.pigment", "item.tint")
    .replaceAll("a.absorption", "item.optical")
    .replaceAll("gain", "tint");
  code = read(__dirname, "behind.wgsl").replace("// BICUBIC", filter).replace("// TRANSMISSION", optics);
}

const manifest = JSON.parse(fs.readFileSync(path.join(root, "frames.json"), "utf8"));
assert.deepEqual(manifest.errors, []);
const { draws, projCam, w, h, fog, lamps } = manifest.data[0];
assert.equal(lamps, 1);
const keys = [...new Set(draws.map((o) => o.id))];
const arrays = keys.map((id) => ["xyz", "idx"].map((key) => fs.readFileSync(file(key + id), "base64")));
const native = rear || process.argv.includes("--texture");
if (rear)
  for (const d of draws) {
    const name = file("normal" + d.id);
    if (!d.optics) continue;
    assert.deepEqual(d.optics.world, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    assert(!d.optics.maps.some(Boolean));
    arrays[d.id][2] = fs.readFileSync(name, "base64");
  }
const { eye, matrix } = manifest.data[0];
const radiance = rear ? fs.readFileSync(file("energynativeopaque"), "base64") : null;

const input = {
  w,
  h,
  draws,
  projCam,
  fog,
  arrays,
  native,
  rear,
  eye,
  matrix,
  mip,
  radiance,
  code: native ? code.replace("vec4f(q.xy,", "vec4f(q.x,-q.y,") : code,
};
async function execute({ w, h, draws, projCam, fog, arrays, native, rear, eye, matrix, mip, radiance, code }) {
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: "high-performance" });
  if (adapter.info.vendor !== "nvidia") throw Error(adapter.info.vendor);
  const device = await adapter.requestDevice();
  device.pushErrorScope("validation");
  const mod = device.createShaderModule({ code });
  const info = await mod.getCompilationInfo();
  if (info.messages.length) throw Error(JSON.stringify(info.messages.map((m) => [m.lineNum, m.message])));
  const upload = (data, usage) => {
    const b = device.createBuffer({ size: data.byteLength, usage: GPUBufferUsage.COPY_DST | usage });
    device.queue.writeBuffer(b, 0, data);
    return b;
  };
  const geometry = arrays.map((parts) =>
    parts.map((a, j) => upload(Uint8Array.fromBase64(a), j === 1 ? GPUBufferUsage.INDEX : GPUBufferUsage.VERTEX))
  );
  const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
    packets = [];
  const uniforms = [...projCam, fog?.near || 0, fog?.far || 0, fog?.density || 0, +(!!fog && draws.find((d) => d.lamp).lamp.fog)];
  if (rear) uniforms.push(...matrix, ...eye, 1);
  for (const d of draws) {
    d.startInstance = packets.length / (rear ? 52 : 36);
    const input = [];
    if (rear) {
      const m = d.optics;
      if (!m) input.push(...Array(16).fill(0));
      else {
        const F = ((m.ior - 1) / (m.ior + 1)) ** 2;
        const spec = m.specularColor.map((c, i) => Math.min(F * c, 1) * m.specularIntensity * (1 - m.metalness) + m.metalness * m.color[i]);
        input.push(
          ...m.color.map((c) => c * (1 - m.metalness)),
          0,
          ...m.attenuationColor,
          m.attenuationDistance,
          d.transmission,
          m.ior,
          m.roughness,
          m.thickness,
          ...spec,
          m.specularIntensity * (1 - m.metalness) + m.metalness
        );
      }
    }
    for (let j = 0; j < d.instances; j++)
      packets.push(
        ...d.view,
        ...(d.instanced ? d.instanced.slice(j * 16, j * 16 + 16) : identity),
        ...(d.lamp ? [...d.lamp.radiance, 1] : [0, 0, 0, 0]),
        ...input
      );
  }
  const items = upload(new Float32Array(packets), GPUBufferUsage.STORAGE);
  const scene = upload(new Float32Array(uniforms), GPUBufferUsage.UNIFORM);
  const extra = [],
    bindings = [];
  if (rear) {
    const tex = device.createTexture({
      size: [w, h],
      format: "rgba16float",
      mipLevelCount: 1 + Math.floor(Math.log2(w)),
      usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.TEXTURE_BINDING,
    });
    const data = new Float16Array(new Float32Array(Uint8Array.fromBase64(radiance).buffer));
    device.queue.writeTexture({ texture: tex }, data, { bytesPerRow: w * 8 }, [w, h]);
    const linear = device.createSampler({ minFilter: "linear", magFilter: "linear", mipmapFilter: "linear" });
    const reduce = await device.createComputePipelineAsync({
      layout: "auto",
      compute: { module: device.createShaderModule({ code: mip }), entryPoint: "reduce" },
    });
    const encoder = device.createCommandEncoder();
    const view = (baseMipLevel) => tex.createView({ baseMipLevel, mipLevelCount: 1 });
    for (let l = 1; l < tex.mipLevelCount; l++) {
      const pass = encoder.beginComputePass();
      const entries = [view(l - 1), linear, view(l)].map((resource, binding) => ({ resource, binding }));
      pass.setPipeline(reduce);
      pass.setBindGroup(0, device.createBindGroup({ layout: reduce.getBindGroupLayout(0), entries }));
      pass.dispatchWorkgroups(Math.ceil((w >> l) / 8), Math.ceil(Math.max(1, h >> l) / 8));
      pass.end();
    }
    device.queue.submit([encoder.finish()]);
    extra.push({ binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: {} }, { binding: 3, visibility: GPUShaderStage.FRAGMENT, sampler: {} });
    bindings.push({ binding: 2, resource: tex.createView() }, { binding: 3, resource: linear });
  }
  const groupLayout = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: "read-only-storage" } },
      { binding: 1, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: "uniform" } },
      ...extra,
    ],
  });
  const layout = device.createPipelineLayout({ bindGroupLayouts: [groupLayout] });
  const group = device.createBindGroup({
    layout: groupLayout,
    entries: [items, scene].map((buffer, binding) => ({ binding, resource: { buffer } })).concat(bindings),
  });
  const pipelines = new Map();
  const formats = ["never", "always", "less", "less-equal", "equal", "greater-equal", "greater", "not-equal"];
  for (const d of draws) {
    if (!d.write && !d.lamp) continue;
    if (d.count % 3 !== 0) throw Error("Non triangles " + d.name);
    const key = JSON.stringify([d.test, d.write, d.func, d.side, d.reverse, d.offset]);
    d.key = key;
    if (pipelines.has(key)) continue;
    pipelines.set(
      key,
      await device.createRenderPipelineAsync({
        layout,
        vertex: {
          module: mod,
          entryPoint: "vs",
          buffers: [
            { arrayStride: 12, attributes: [{ shaderLocation: 0, offset: 0, format: "float32x3" }] },
            ...(rear ? [{ arrayStride: 12, attributes: [{ shaderLocation: 1, offset: 0, format: "float32x3" }] }] : []),
          ],
        },
        fragment: { module: mod, entryPoint: "fs", targets: [{ format: "rgba16float" }] },
        primitive: { topology: "triangle-list", cullMode: ["back", "front", "none"][d.side], frontFace: d.reverse !== native ? "cw" : "ccw" },
        multisample: { count: 4 },
        depthStencil: {
          format: "depth24plus",
          depthWriteEnabled: d.write,
          depthCompare: d.test ? formats[d.func] : "always",
          depthBias: d.offset?.[1] || 0,
          depthBiasSlopeScale: d.offset?.[0] || 0,
        },
      })
    );
  }
  const tex = (format, count, mask = 0) =>
    device.createTexture({ size: [w, h], format, sampleCount: count, usage: GPUTextureUsage.RENDER_ATTACHMENT | mask });
  const multi = tex("rgba16float", 4),
    resolved = tex("rgba16float", 1, GPUTextureUsage.COPY_SRC),
    depth = tex("depth24plus", 4);
  const out = device.createBuffer({ size: w * h * 8, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  const run = async (mode) => {
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        { view: multi.createView(), resolveTarget: resolved.createView(), loadOp: "clear", clearValue: [0, 0, 0, 0], storeOp: "discard" },
      ],
      depthStencilAttachment: { view: depth.createView(), depthLoadOp: "clear", depthStoreOp: "discard", depthClearValue: 1 },
    });
    pass.setBindGroup(0, group);
    for (const d of draws) {
      if (!d.key || (!d.lamp && mode === "alone") || (mode === "opaque" && d.transmission > 0)) continue;
      pass.setPipeline(pipelines.get(d.key));
      pass.setVertexBuffer(0, geometry[d.id][0]);
      if (rear) pass.setVertexBuffer(1, geometry[d.id][2] || geometry[d.id][0]);
      pass.setIndexBuffer(geometry[d.id][1], "uint32");
      pass.drawIndexed(d.count, d.instances, d.start, 0, d.startInstance);
    }
    pass.end();
    encoder.copyTextureToBuffer({ texture: resolved }, { buffer: out, bytesPerRow: w * 8 }, [w, h]);
    device.queue.submit([encoder.finish()]);
    await out.mapAsync(GPUMapMode.READ);
    const data = new Float16Array(out.getMappedRange());
    const forward = new Float32Array(w * h * 4);
    for (let y = 0; y < h; y++) forward.set(data.subarray(y * w * 4, (y + 1) * w * 4), (native ? y : h - 1 - y) * w * 4);
    out.unmap();
    return new Uint8Array(forward.buffer).toBase64();
  };
  const results = {};
  for (const mode of rear ? ["rear"] : ["alone", "opaque", "whole"]) {
    const image = await run(mode);
    if (image !== (await run(mode))) throw Error("Repeat failed");
    results[mode] = image;
  }
  const issue = await device.popErrorScope();
  if (issue) throw Error(issue.message);
  device.destroy();
  return results;
}
(async () => {
  const b = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const page = await b.newPage();
    await page.route("**/*", (r) => r.fulfill({ body: "", contentType: "text/html" }));
    await page.goto("https://localhost/");
    const results = await page.evaluate(execute, input);
    const blank = fs.readFileSync(file("blackMip0"));
    const background = new Float32Array(blank.buffer, blank.byteOffset, w * h * 4);
    for (const [variant, raw] of Object.entries(results)) {
      const mode = rear ? variant : (native ? "native" : "") + variant;
      fs.writeFileSync(file("energy" + mode), Buffer.from(raw, "base64"));
      const data = fs.readFileSync(file("energy" + mode));
      const light = new Float32Array(data.buffer, data.byteOffset, w * h * 4),
        candidate = background.slice();
      let hits = 0;
      for (let i = 0; i < w * h; i++) {
        if (light[4 * i + 3] > 0) hits++;
        for (let j = 0; j < 3; j++) candidate[4 * i + j] += light[4 * i + j];
      }
      console.log(mode, hits);
      fs.writeFileSync(file(mode + "Mip0"), Buffer.from(candidate.buffer));
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
