const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = path.join(process.env.OUT, "captures");
const read = (k) => fs.readFileSync(k, "utf8").replaceAll("\r\n", "\n");
const study = "artwork/concepts/coastal-home/2026-12-29-";
const wave = read(study + "wave-port/waves.wgsl");
const snell = wave.slice(wave.indexOf("fn fresnel("), wave.indexOf("// seaReflectance restricted"));
const filter = read(study + "reflected/mirror.wgsl")
  .replace("depthMap: texture_2d<f32>", "depthMap: texture_2d<f32>;\n@group(0) @binding(6) var nearest:sampler")
  .replace(
    "return textureLoad(depthMap,",
    "if(ocean.info.w==1.){return 1.;} if(ocean.info.w==2.){return textureSampleLevel(depthMap,nearest,uv,0.).r;} return textureLoad(depthMap,"
  )

  .replace("base:vec3f)->vec3f", "base:vec3f,incidence:f32,swash:f32)->vec3f")
  .replace("let angle=max(0.,dot(n,-incoming));", "let angle=incidence;")
  .replace("mean<.29 && readDepth", "mean<.29 && swash<.02 && readDepth");
assert(filter.includes("swash<.02"));
const shader = read(path.join(__dirname, "join.wgsl")).replace("// reflection functions inserted by driver", snell + filter);
const dir = path.join(process.env.WORK, process.argv[2]);
fs.mkdirSync(dir);
fs.writeFileSync(path.join(dir, "shader.wgsl"), shader);
(async () => {
  const frames = JSON.parse(read(path.join(base, "frames.json")));
  assert.deepEqual(frames.errors, []);
  const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const page = await browser.newPage();
    let index = 0;
    const files = [
      "mirror",
      "mirrorZ",
      "hit",
      "world",
      "normal",
      "slope",
      "base",
      "terms",
      "light",
      "land",
      "black",
      "white",
      "waveZ",
      "landZ",
      "first",
      "noFacade",
    ];
    await page.route("**/*", (r) => {
      const name = new URL(r.request().url()).pathname.slice(1);
      if (!name) return r.fulfill({ body: "<!doctype html>", contentType: "text/html" });
      if (!files.includes(name)) return r.abort();
      return r.fulfill({ body: fs.readFileSync(path.join(base, index + "-" + name + ".bin")), contentType: "application/octet-stream" });
    });
    await page.goto("http://127.0.0.1:4182/");
    for (const [i, meta] of frames.data.entries()) {
      index = i;
      const result = await page.evaluate(replay, { meta, files, shader });
      const { images, ...stats } = result;
      console.log(i, stats);
      assert(/nvidia/i.test(stats.gpu) && stats.repeat);
      for (const [k, s] of Object.entries(images)) fs.writeFileSync(path.join(dir, i + "-" + k + ".bin"), Buffer.from(s, "base64"));
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
async function replay({ meta: m, files, shader }) {
  const inputs = Object.fromEntries(await Promise.all(files.map(async (k) => [k, await (await fetch(k)).arrayBuffer()])));
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: "high-performance" }),
    device = await adapter.requestDevice({ requiredFeatures: ["float32-filterable"] }),
    q = device.queue;
  const B = GPUBufferUsage,
    U = GPUTextureUsage,
    errors = [];
  device.addEventListener("uncapturederror", (e) => errors.push(e.error.message));
  const module = device.createShaderModule({ code: shader });
  const info = await module.getCompilationInfo();
  for (const e of info.messages) if (e.type === "error") throw Error(e.lineNum + ":" + e.linePos + " " + e.message);
  const pipeline = await device.createComputePipelineAsync({ layout: "auto", compute: { module, entryPoint: "joined" } });
  const pixels = m.w * m.h,
    packed = new Float32Array(pixels * 40);
  for (const [j, key] of files.slice(2, 12).entries()) {
    const v = new Float32Array(inputs[key]);
    if (v.length !== pixels * 4) throw Error(key);
    for (let k = 0; k < pixels; k++) for (let c = 0; c < 4; c++) packed[k * 40 + j * 4 + c] = v[k * 4 + c];
  }
  for (const [j, key] of ["waveZ", "landZ"].entries()) {
    const v = new Float32Array(inputs[key]);
    for (let k = 0; k < pixels; k++) packed[k * 40 + 23 + j * 4] = v[k];
  }
  const tex = (key, format, bpp) => {
    const size = [m.mw, m.mh],
      texture = device.createTexture({ size, format, usage: U.TEXTURE_BINDING | U.COPY_DST });
    q.writeTexture({ texture }, inputs[key], { bytesPerRow: m.mw * bpp }, size);
    return texture.createView();
  };
  const buffer = (size, usage) => device.createBuffer({ size, usage });
  const block = new Float32Array([
    ...m.proj,
    ...m.back,
    ...m.eye,
    m.seconds,
    1 / m.mw,
    1 / m.mh,
    m.mix,
    0,
    ...m.matrix,
    ...(m.fogRGB || [0, 0, 0]),
    Number(!!m.fog),
    m.fog?.near ?? 0,
    m.fog?.far ?? 1,
    m.fog?.density ?? 0,
    0,
  ]);
  const params = buffer(block.byteLength, B.UNIFORM | B.COPY_DST),
    data = buffer(packed.byteLength, B.STORAGE | B.COPY_DST);
  q.writeBuffer(data, 0, packed);
  const n = pixels * 64,
    target = buffer(n, B.STORAGE | B.COPY_SRC),
    read = buffer(n, B.COPY_DST | B.MAP_READ);
  const resources = [
    { buffer: params },
    tex("mirror", "rgba16float", 8),
    tex("mirrorZ", "r32float", 4),
    device.createSampler({ magFilter: "linear", minFilter: "linear" }),
    { buffer: data },
    { buffer: target },
    device.createSampler({ magFilter: "nearest", minFilter: "nearest" }),
  ];
  let group = device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: resources.map((resource, binding) => ({ resource, binding })),
  });
  async function run(gain, flat) {
    block[38] = gain;
    block[39] = flat;
    q.writeBuffer(params, 0, block);
    const enc = device.createCommandEncoder(),
      pass = enc.beginComputePass();
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, group);
    pass.dispatchWorkgroups(Math.ceil(pixels / 64));
    pass.end();
    enc.copyBufferToBuffer(target, 0, read, 0, n);
    q.submit([enc.finish()]);
    await read.mapAsync(GPUMapMode.READ);
    const copy = new Uint8Array(read.getMappedRange()).toBase64();
    read.unmap();
    if (errors.length) throw Error(errors.join());
    return copy;
  }
  const images = { full: await run(1, 2), flat: await run(1, 1), off: await run(0, 2), manual: await run(1, 0) };
  const repeat = images.full === (await run(1, 2));
  for (const key of ["first", "noFacade"]) {
    resources[1] = tex(key, "rgba16float", 8);
    group = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: resources.map((resource, binding) => ({ resource, binding })),
    });
    images[key] = await run(1, 2);
  }
  device.destroy();
  return { images, repeat, gpu: adapter.info.vendor };
}
