const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict"),
  { chromium } = require("playwright");
const [root, out] = process.argv.slice(2);
assert(root && out && path.resolve(root) !== path.resolve(out));
const read = (k) => fs.readFileSync(path.join(root, "0-" + k + ".bin"), "base64");
const {
  data: [frame],
  errors,
} = JSON.parse(fs.readFileSync(path.join(root, "frames.json"), "utf8"));
assert.deepEqual(errors, []);
assert.equal(frame.w, 640);
assert.equal(frame.h, 360);
const input = {
  lamp: frame.draws.find((d) => d.lamp).lamp.radiance,
  samples: Array.from({ length: 4 }, (_, q) => read("sample32q" + q + "Mip0")),
  mask: read("membership"),
  code: fs.readFileSync(path.join(__dirname, "store.wgsl"), "utf8"),
};
async function run({ lamp, samples, mask, code }) {
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: "high-performance" });
  if (adapter.info.vendor !== "nvidia") throw Error(adapter.info.vendor);
  const device = await adapter.requestDevice();
  device.pushErrorScope("validation");
  const shader = device.createShaderModule({ code });
  const info = await shader.getCompilationInfo();
  if (info.messages.length) throw Error(info.messages.map((m) => [m.lineNum, m.message]).join(","));
  const pipeline = await device.createRenderPipelineAsync({
    layout: "auto",
    vertex: { module: shader, entryPoint: "vs" },
    fragment: { module: shader, entryPoint: "fs", targets: [{ format: "rgba16float" }] },
    primitive: { topology: "triangle-list" },
    multisample: { count: 4 },
  });
  const load = (s) => new Float32Array(Uint8Array.fromBase64(s).buffer);
  const w = 640,
    h = 360,
    n = w * h;
  const fields = new Float32Array(16 * n),
    members = new Uint32Array(n);
  for (const [index, s] of samples.entries()) {
    const data = load(s);
    if (data.length !== n * 4 || data.some((x) => !Number.isFinite(x) || x < 0 || x > 16000)) throw Error("Input outside the calibrated range");
    fields.set(data, index * n * 4);
  }
  for (let j = 0; j < fields.length; j++) fields[j] *= 4;
  const pattern = load(mask);
  for (let j = 0; j < n; j++) {
    const id = pattern[4 * j + 3] * 4;
    if (!Number.isInteger(id) || id < 0 || id > 15) throw Error("Invalid coverage");
    members[j] = id;
  }
  const upload = (array, usage) => {
    const buffer = device.createBuffer({ usage: usage | GPUBufferUsage.COPY_DST, size: array.byteLength });
    device.queue.writeBuffer(buffer, 0, array);
    return buffer;
  };
  const energy = upload(new Float32Array(4), GPUBufferUsage.UNIFORM);
  const entries = [upload(fields, GPUBufferUsage.STORAGE), upload(members, GPUBufferUsage.STORAGE), energy].map((buffer, binding) => ({
    binding,
    resource: { buffer },
  }));
  const group = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries });
  const msaa = device.createTexture({ format: "rgba16float", sampleCount: 4, size: [w, h], usage: GPUTextureUsage.RENDER_ATTACHMENT });
  const target = device.createTexture({ format: "rgba16float", size: [w, h], usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
  const result = device.createBuffer({ size: n * 8, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  async function render(on, truncate) {
    device.queue.writeBuffer(energy, 0, new Float32Array([...(on ? lamp : [0, 0, 0]), +truncate]));
    const command = device.createCommandEncoder();
    const pass = command.beginRenderPass({
      colorAttachments: [
        { view: msaa.createView(), resolveTarget: target.createView(), loadOp: "clear", storeOp: "discard", clearValue: [0, 0, 0, 0] },
      ],
    });
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, group);
    pass.draw(3);
    pass.end();
    command.copyTextureToBuffer({ texture: target }, { buffer: result, bytesPerRow: w * 8 }, [w, h]);
    device.queue.submit([command.finish()]);
    await result.mapAsync(GPUMapMode.READ);
    const bytes = new Uint8Array(result.getMappedRange()).toBase64();
    result.unmap();
    return bytes;
  }
  const data = {};
  for (const mode of ["native", "truncate"]) {
    const t = mode === "truncate";
    for (const [suffix, on] of [
      ["dark", false],
      ["lit", true],
      ["repeat", true],
      ["restore", false],
    ]) {
      data[mode + "-" + suffix] = await render(on, t);
    }
  }
  const err = await device.popErrorScope();
  if (err) throw Error(err.message);
  device.destroy();
  return data;
}
(async () => {
  const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const page = await browser.newPage();
    await page.route("**/*", (r) => r.fulfill({ contentType: "text/html", body: "<title>Local test</title>" }));
    await page.goto("https://localhost/");
    const results = await page.evaluate(run, input);
    for (const [k, v] of Object.entries(results)) fs.writeFileSync(path.join(out, k + ".bin"), Buffer.from(v, "base64"));
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
