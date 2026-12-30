// From site root. All buffers and shader experiments stay in WORK.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { chromium } = require("playwright");
const root = process.env.WORK,
  run = process.argv[2];
assert(/^[a-z0-9-]+$/.test(run));
const out = path.join(root, run);
fs.mkdirSync(out);
const src = (name) => fs.readFileSync(path.join(__dirname, name), "utf8");
const shader = ["material", "incident", "shade"].map((f) => src(f + ".wgsl")).join("\n");
async function main() {
  const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    const origin = "http://127.0.0.1:4179/";
    let data;
    await page.route("**/*", (r) => {
      if (r.request().url() === origin) return r.fulfill({ body: "<!doctype html><title>Foundation</title>", contentType: "text/html" });
      if (r.request().url() === origin + "inputs") return r.fulfill({ body: data, contentType: "application/json" });
      return r.abort();
    });
    await page.goto(origin);
    for (const [group, ids] of Object.entries({ approach: [0, 2, 7], crossing: [0, 16] })) {
      for (const i of ids) {
        const input = JSON.parse(fs.readFileSync(path.join(root, "raw-" + group, "captures", i + ".json"), "utf8"));
        const id = group + i;
        // Remove all reference buffers entirely before giving data to WebGPU.
        const { images, ...raw } = input;
        assert.equal(images[0], images.at(-1));
        data = JSON.stringify(raw);
        const result = await page.evaluate(render, shader);
        assert(/nvidia/i.test(result.gpu));
        console.log(id, result.gpu, result.count);
        assert.equal(result.count, raw.triangles);
        const { actual, control, repeat } = result;
        assert(actual[0] === repeat[0] && actual[1] === repeat[1] && actual[2] === repeat[2], "Repeat failed");
        [...actual, control[0]].forEach((s, k) => fs.writeFileSync(path.join(out, id + "-" + k + ".bin"), Buffer.from(s, "base64")));
        if (process.argv.includes("--pilot")) return;
      }
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
async function render(shader) {
  const raw = await (await fetch("inputs")).json();
  const { w, h, draws } = raw;
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: "high-performance" });
  const device = await adapter.requestDevice();
  const errors = [];
  device.addEventListener("uncapturederror", (e) => errors.push(e.error.message));
  const code = device.createShaderModule({ code: shader });
  const info = await code.getCompilationInfo();
  for (const m of info.messages) if (m.type === "error") throw Error(m.lineNum + ":" + m.linePos + " " + m.message);
  const q = device.queue,
    U = GPUTextureUsage,
    B = GPUBufferUsage;
  const pipeline = await device.createRenderPipelineAsync({
    layout: "auto",
    vertex: {
      module: code,
      entryPoint: "vs",
      buffers: [0, 1, 2].map((shaderLocation) => ({ arrayStride: 12, attributes: [{ shaderLocation, format: "float32x3", offset: 0 }] })),
    },
    fragment: { module: code, entryPoint: "fs", targets: [0, 1, 2].map(() => ({ format: "rgba16float" })) },
    primitive: { frontFace: "cw", cullMode: "none" },
    depthStencil: { format: "depth24plus", depthWriteEnabled: true, depthCompare: "less-equal" },
  });
  function upload(v, usage) {
    const bytes = typeof v === "string" ? Uint8Array.fromBase64(v) : v;
    const buffer = device.createBuffer({ size: bytes.byteLength, usage: usage | B.COPY_DST });
    q.writeBuffer(buffer, 0, bytes);
    return buffer;
  }
  const maps = raw.maps;
  function tex(key) {
    const { w, h, format, data } = maps[key];
    const tex = device.createTexture({ size: [w, h], format, usage: U.TEXTURE_BINDING | U.COPY_DST });
    q.writeTexture({ texture: tex }, Uint8Array.fromBase64(data), { bytesPerRow: w * (format === "rgba8unorm" ? 4 : 8) }, [w, h]);
    return tex.createView();
  }
  const incident = [
    ...["slfPositions", "slfMoments", "slfCoefficients"].map((k) => ({ buffer: upload(maps[k].data, B.STORAGE) })),
    tex("envMap"),
    device.createSampler({ minFilter: "linear", magFilter: "linear" }),
    tex("directionalShadowMap[0]"),
  ];
  function lights(u) {
    if (u.slfReady !== 1 || u.envMapRotation.join() !== "1,0,0,0,1,0,0,0,1") throw Error("Unported material input");
    const prefix = "directionalLightShadows[0].";
    const a = [
      ...u.viewMatrix,
      ...u["directionalShadowMatrix[0]"],
      ...u["directionalLights[0].color"],
      u[prefix + "shadowBias"],
      u[prefix + "shadowNormalBias"],
      u.installActive,
      u.envMapIntensity,
      0,
    ];
    const add = (name, i, w = 0) => {
      const vec = u[name + "[" + i + "]"];
      a.push(...vec);
      if (vec.length === 3) a.push(w);
    };
    for (let i = 0; i < 4; i++) add("slfFallback", i);
    for (let i = 0; i < 16; i++) for (const part of ["Min", "Max", "Frame", "Axis"]) add("slfRegion" + part, i);
    for (let i = 0; i < 18; i++) for (const part of ["A", "B", "Color", "Min", "Max"]) add("installLine" + part, i);
    for (let i = 0; i < 10; i++)
      for (const part of ["Position", "Color", "Cone", "Min", "Max"]) add("installPoint" + part, i, u["installShadeTransmission[" + i + "]"]);
    if (a.length !== 872 || !a.every(Number.isFinite)) throw Error("Source block " + a.length);
    return upload(new Float32Array(a), B.STORAGE);
  }
  let count = 0;
  const list = draws.map((d) => {
    const u = d.uniforms;
    if (!d.ccw || u.isOrthographic || u.surfaceOctaves !== 3 || u.contactEnabled || u.metalness !== 0 || d.count % 3) throw Error("Missing feature");
    const nm = u.normalMatrix,
      p = "spotLights[0].";
    const a = [
      ...u.modelMatrix,
      ...u.modelViewMatrix,
      ...u.projectionMatrix,
      ...nm.slice(0, 3),
      0,
      ...nm.slice(3, 6),
      0,
      ...nm.slice(6),
      0,
      ...u.diffuse,
      u.roughness,
      u.coastalSoil,
      u.shellCover,
      0,
      Number(u.receiveShadow),
      ...u.fogColor,
      u.fogNear,
      ...u["directionalLights[0].direction"],
      u.fogFar,
      ...u[p + "direction"],
      u[p + "coneCos"],
      u[p + "penumbraCos"],
      0,
      0,
      0,
    ];
    for (let i = 0; i < 8; i++) {
      const key = i === 7 ? p : "pointLights[" + i + "].";
      a.push(...u[key + "position"], u[key + "distance"], ...u[key + "color"], u[key + "decay"]);
    }
    if (a.length !== 148 || !a.every(Number.isFinite)) throw Error("Bad uniform block " + a.length);
    count += d.count / 3;
    const ub = upload(new Float32Array(a), B.UNIFORM);
    const group = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: ub } },
        { binding: 1, resource: { buffer: lights(u) } },
        ...incident.map((resource, i) => ({ binding: i + 2, resource })),
      ],
    });
    return { group, ub, buffers: [d.position, d.normal, d.color].map((s) => upload(s, B.VERTEX)), idx: upload(d.indices, B.INDEX), count: d.count };
  });
  const textures = [0, 1, 2].map(() => device.createTexture({ size: [w, h], format: "rgba16float", usage: U.RENDER_ATTACHMENT | U.COPY_SRC }));
  const depth = device.createTexture({ size: [w, h], format: "depth24plus", usage: U.RENDER_ATTACHMENT });
  const bytes = w * h * 8;
  const read = device.createBuffer({ size: bytes * 3, usage: B.COPY_DST | B.MAP_READ });
  async function draw(control) {
    const enc = device.createCommandEncoder();
    const pass = enc.beginRenderPass({
      colorAttachments: textures.map((img) => ({ view: img.createView(), loadOp: "clear", clearValue: [0, 0, 0, 0], storeOp: "store" })),
      depthStencilAttachment: { view: depth.createView(), depthClearValue: 1, depthLoadOp: "clear", depthStoreOp: "store" },
    });
    pass.setPipeline(pipeline);
    for (const d of list) {
      q.writeBuffer(d.ub, 66 * 4, new Float32Array([control]));
      pass.setBindGroup(0, d.group);
      d.buffers.forEach((b, i) => pass.setVertexBuffer(i, b));
      pass.setIndexBuffer(d.idx, "uint32");
      pass.drawIndexed(d.count);
    }
    pass.end();
    textures.forEach((texture, i) => enc.copyTextureToBuffer({ texture }, { buffer: read, offset: i * bytes, bytesPerRow: w * 8 }, [w, h]));
    q.submit([enc.finish()]);
    await read.mapAsync(GPUMapMode.READ);
    const a = [0, 1, 2].map((i) => new Uint8Array(read.getMappedRange(i * bytes, bytes)).toBase64());
    read.unmap();
    return a;
  }
  const actual = await draw(0),
    control = await draw(1),
    repeat = await draw(0);
  if (errors.length) throw Error(errors.join(","));
  device.destroy();
  return { gpu: adapter.info.vendor + " " + adapter.info.architecture, count, actual, control, repeat };
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
