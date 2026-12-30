const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const root = process.argv[2],
  frames = JSON.parse(fs.readFileSync(path.join(root, "frames.json"), "utf8"));
assert.equal(frames.data.length, frames.data[0].crop ? 1 : 2);
assert.deepEqual(frames.errors, []);
const shader = fs.readFileSync(path.join(__dirname, "glass.wgsl"), "utf8");
const mip = fs.readFileSync(path.join(__dirname, "mip.wgsl"), "utf8");
async function execute({ shader, mip, levels, payload, matrices, width, height, count }) {
  const load = (x) => new Float32Array(Uint8Array.fromBase64(x).buffer);
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: "high-performance" });
  if (adapter.info.vendor !== "nvidia") throw Error(adapter.info.vendor);
  const d = await adapter.requestDevice();
  d.pushErrorScope("validation");
  const module = d.createShaderModule({ code: shader }),
    info = await module.getCompilationInfo();
  if (info.messages.length) throw Error(JSON.stringify(info.messages.map((m) => [m.lineNum, m.message])));
  const pipeline = await d.createComputePipelineAsync({ layout: "auto", compute: { module, entryPoint: "transmit" } });
  const tex = d.createTexture({
    size: [width, height],
    format: "rgba16float",
    mipLevelCount: 1 + Math.floor(Math.log2(width)),
    usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.TEXTURE_BINDING,
  });
  for (const [mipLevel, base64] of levels.entries()) {
    const w = width >> mipLevel,
      h = Math.max(1, height >> mipLevel),
      data = new Float16Array(load(base64));
    d.queue.writeTexture({ texture: tex, mipLevel }, data, { bytesPerRow: w * 8 }, [w, h]);
  }
  if (levels.length === 1) {
    const mipPipeline = await d.createComputePipelineAsync({
      layout: "auto",
      compute: { module: d.createShaderModule({ code: mip }), entryPoint: "reduce" },
    });
    const encoder = d.createCommandEncoder();
    const view = (baseMipLevel) => tex.createView({ baseMipLevel, mipLevelCount: 1 });
    const linear = d.createSampler({ minFilter: "linear", magFilter: "linear" });
    for (let l = 1; l < tex.mipLevelCount; l++) {
      const pass = encoder.beginComputePass();
      const bind = d.createBindGroup({
        layout: mipPipeline.getBindGroupLayout(0),
        entries: [view(l - 1), linear, view(l)].map((resource, binding) => ({ resource, binding })),
      });
      pass.setPipeline(mipPipeline);
      pass.setBindGroup(0, bind);
      pass.dispatchWorkgroups(Math.ceil((width >> l) / 8), Math.ceil(Math.max(1, height >> l) / 8));
      pass.end();
    }
    d.queue.submit([encoder.finish()]);
  }
  const make = (usage, data) => {
    const buffer = d.createBuffer({ usage: usage | GPUBufferUsage.COPY_DST, size: data.byteLength });
    d.queue.writeBuffer(buffer, 0, data);
    return { buffer };
  };
  const size = count * 48;
  const output = d.createBuffer({ size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
  const stage = d.createBuffer({ size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  const resources = [
    tex.createView(),
    d.createSampler({ minFilter: "linear", magFilter: "linear", mipmapFilter: "linear" }),
    make(GPUBufferUsage.UNIFORM, new Float32Array(matrices)),
    make(GPUBufferUsage.STORAGE, load(payload)),
    { buffer: output },
  ];
  const group = d.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: resources.map((resource, binding) => ({ resource, binding })) });
  const compute = async () => {
    const encoder = d.createCommandEncoder(),
      pass = encoder.beginComputePass();
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, group);
    pass.dispatchWorkgroups(Math.ceil(count / 64));
    pass.end();
    encoder.copyBufferToBuffer(output, 0, stage, 0, size);
    d.queue.submit([encoder.finish()]);
    await stage.mapAsync(GPUMapMode.READ);
    const raw = new Uint8Array(stage.getMappedRange()).toBase64();
    stage.unmap();
    return raw;
  };
  const raw = await compute();
  if (raw !== (await compute())) throw Error("Nondeterministic");
  const issue = await d.popErrorScope();
  if (issue) throw Error(issue.message);
  d.destroy();
  return raw;
}
(async () => {
  const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const page = await browser.newPage();
    await page.route("**/*", (r) => r.fulfill({ body: "", contentType: "text/html" }));
    await page.goto("https://localhost/");
    for (const [i, frame] of frames.data.entries()) {
      const file = (k) => path.join(root, i + "-" + k + ".bin");
      const { records: count, w: width, h: height } = frame;
      if (!count) continue;
      const raw = fs.readFileSync(file("fields"));
      assert.equal(raw.length, count * 40 * 4);
      const data = Buffer.alloc(count * 28 * 4);
      for (let j = 0; j < count; j++) raw.copy(data, j * 112, j * 160 + 16, j * 160 + 128);
      for (const key of ["both", "noRefracted"])
        for (const rebuild of [false, true]) {
          const levels = Array.from({ length: rebuild ? 1 : 1 + Math.floor(Math.log2(width)) }, (_, n) =>
            fs.readFileSync(file(key + "Mip" + n)).toString("base64")
          );
          const response = await page.evaluate(execute, {
            shader,
            mip,
            count,
            width,
            height,
            levels,
            payload: data.toString("base64"),
            matrices: [...frame.projCam, ...frame.matrix],
          });
          fs.writeFileSync(file((rebuild ? "rebuilt" : "replay") + key), Buffer.from(response, "base64"));
          console.log(i, key, rebuild, count);
        }
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
