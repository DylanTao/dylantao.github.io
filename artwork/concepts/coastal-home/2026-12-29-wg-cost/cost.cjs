// Isolated WebGPU cost, measured with the archived four-draw foundation inputs.
// Run from the site root with NODE_PATH, WORK, OUT and STUDY as described in README.md.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { chromium } = require("playwright");
const { WORK, OUT, STUDY, RUN = "final" } = process.env;
const section = process.argv[2];
assert(["forward", "reverse", "pilot"].includes(section));
const trials = [
  ["approach", 0],
  ["approach", 2],
  ["approach", 7],
  ["crossing", 0],
  ["crossing", 16],
];
if (section === "reverse") trials.reverse();
if (section === "pilot") trials.length = 1;
const source = ["material", "incident", "shade"].map((name) => fs.readFileSync(path.join(STUDY, name + ".wgsl"), "utf8")).join("\n");
const shader = source
  .replace(/struct Outputs \{[^}]*\}/, "")
  .replace("->Outputs{", "->@location(0) vec4f{")
  .replace(
    "return Outputs(vec4f(mix(illum,u.fog.rgb,fog),1.),vec4f(m.diffuse,1.),vec4f(m.normal,m.roughness));",
    "return vec4f(mix(illum,u.fog.rgb,fog),1.);"
  );
assert(!shader.includes("Outputs"));
assert(shader.includes("return vec4f(mix(illum,u.fog.rgb,fog),1.);"));
const hash = (data) => crypto.createHash("sha256").update(data).digest("hex");
const output = path.join(OUT, section);
fs.mkdirSync(output);
async function trial(group, i) {
  const id = group + i;
  const input = fs.readFileSync(path.join(WORK, "raw-" + group, "captures", i + ".json"));
  const { images, ...raw } = JSON.parse(input);
  assert.equal(images[0], images.at(-1));
  assert.equal(raw.draws.length, 4);
  assert.equal(raw.w, 384);
  assert.equal(raw.h, 384);
  assert.equal(raw.triangles, 109795);
  const data = JSON.stringify(raw);
  const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    const origin = "http://127.0.0.1:4179/";
    await page.route("**/*", (route) => {
      const url = route.request().url();
      if (url === origin)
        return route.fulfill({
          body: "<!doctype html><title>Foundation timing</title>",
          contentType: "text/html",
          headers: { "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp" },
        });
      if (url === origin + "inputs") return route.fulfill({ body: data, contentType: "application/json" });
      return route.abort();
    });
    await page.goto(origin);
    const result = await page.evaluate(render, shader);
    assert.deepEqual(errors, []);
    assert(/nvidia/i.test(result.gpu));
    assert.equal(result.triangles, 109795);
    assert.equal(result.draws, 4);
    const reference = fs.readFileSync(path.join(WORK, RUN, id + "-0.bin"));
    assert.equal(reference.length, 384 * 384 * 8);
    const { first, last, ...metrics } = result;
    for (const [point, image] of [
      ["first", first],
      ["last", last],
    ]) {
      const actual = Buffer.from(image, "base64");
      fs.writeFileSync(path.join(output, id + "-" + point + ".bin"), actual);
      assert(actual.equals(reference), id + " " + point + " differs from the three-output foundation pass");
    }
    const record = { section, id, chromium: browser.version(), reference: hash(reference), input: hash(input), shader: hash(shader), ...metrics };
    fs.writeFileSync(path.join(output, id + ".json"), JSON.stringify(record, null, 2));
    console.log(id, result.gpu, result.stamp, "first ms", result.startup.first, "batch", result.samples[0]);
  } finally {
    await browser.close();
  }
}

async function render(shader) {
  const raw = await (await fetch("inputs")).json();
  const { w, h, draws } = raw;
  // Clock starts with parsed local inputs. The uploads below include base64 decoding.
  const t = () => performance.now();
  const started = t();
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: "high-performance" });
  if (!adapter) throw Error("No WebGPU adapter");
  const stamp = adapter.features.has("timestamp-query");
  const device = await adapter.requestDevice({ requiredFeatures: stamp ? ["timestamp-query"] : [] });
  const ready = t();
  const errors = [];
  device.addEventListener("uncapturederror", (event) => errors.push(event.error.message));
  device.pushErrorScope("validation");
  const code = device.createShaderModule({ code: shader });
  const q = device.queue,
    U = GPUTextureUsage,
    B = GPUBufferUsage;
  const resident = { vertex: 0, index: 0, uniform: 0, storage: 0, environment: 0, shadow: 0, colour: w * h * 8, depth24plusTexels: w * h };
  const pipeline = await device.createRenderPipelineAsync({
    layout: "auto",
    vertex: {
      module: code,
      entryPoint: "vs",
      buffers: [0, 1, 2].map((shaderLocation) => ({ arrayStride: 12, attributes: [{ shaderLocation, format: "float32x3", offset: 0 }] })),
    },
    fragment: { module: code, entryPoint: "fs", targets: [{ format: "rgba16float" }] },
    primitive: { frontFace: "cw", cullMode: "none" },
    depthStencil: { format: "depth24plus", depthWriteEnabled: true, depthCompare: "less-equal" },
  });
  const compiled = t();
  function upload(v, usage) {
    const bytes = typeof v === "string" ? Uint8Array.fromBase64(v) : v;
    const name = usage === B.UNIFORM ? "uniform" : usage === B.INDEX ? "index" : usage === B.VERTEX ? "vertex" : "storage";
    resident[name] += bytes.byteLength;
    const buffer = device.createBuffer({ size: bytes.byteLength, usage: usage | B.COPY_DST });
    q.writeBuffer(buffer, 0, bytes);
    return buffer;
  }
  const maps = raw.maps;
  function tex(key) {
    const { w, h, format, data } = maps[key];
    resident[key === "envMap" ? "environment" : "shadow"] += w * h * (format === "rgba8unorm" ? 4 : 8);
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
  const colour = device.createTexture({ size: [w, h], format: "rgba16float", usage: U.RENDER_ATTACHMENT | U.COPY_SRC });
  const depth = device.createTexture({ size: [w, h], format: "depth24plus", usage: U.RENDER_ATTACHMENT });
  const passInfo = {
    colorAttachments: [{ view: colour.createView(), loadOp: "clear", clearValue: [0, 0, 0, 0], storeOp: "store" }],
    depthStencilAttachment: { view: depth.createView(), depthClearValue: 1, depthLoadOp: "clear", depthStoreOp: "store" },
  };
  function encode(enc, desc) {
    const pass = enc.beginRenderPass(desc);
    pass.setPipeline(pipeline);
    for (const d of list) {
      pass.setBindGroup(0, d.group);
      d.buffers.forEach((b, i) => pass.setVertexBuffer(i, b));
      pass.setIndexBuffer(d.idx, "uint32");
      pass.drawIndexed(d.count);
    }
    pass.end();
  }
  const uploaded = t();
  const firstEncoder = device.createCommandEncoder();
  encode(firstEncoder, passInfo);
  q.submit([firstEncoder.finish()]);
  await q.onSubmittedWorkDone();
  const consumed = t();
  const startup = {
    adapterDevice: ready - started,
    pipeline: compiled - ready,
    setup: uploaded - compiled,
    submitDrain: consumed - uploaded,
    first: consumed - started,
  };
  const pixelBuffer = device.createBuffer({ size: resident.colour, usage: B.MAP_READ | B.COPY_DST });
  async function pixels() {
    const enc = device.createCommandEncoder();
    enc.copyTextureToBuffer({ texture: colour }, { buffer: pixelBuffer, bytesPerRow: w * 8 }, [w, h]);
    q.submit([enc.finish()]);
    await pixelBuffer.mapAsync(GPUMapMode.READ);
    const bytes = new Uint8Array(pixelBuffer.getMappedRange()).toBase64();
    pixelBuffer.unmap();
    return bytes;
  }
  const first = await pixels();
  const batch = 16,
    warm = 8,
    iterations = 64;
  const qs = stamp && device.createQuerySet({ type: "timestamp", count: 2 * batch });
  const resolved = stamp && device.createBuffer({ size: batch * 16, usage: B.QUERY_RESOLVE | B.COPY_SRC });
  const read = stamp && device.createBuffer({ size: batch * 16, usage: B.COPY_DST | B.MAP_READ });
  const desc = Array.from({ length: batch }, (_, i) =>
    stamp ? { ...passInfo, timestampWrites: { querySet: qs, beginningOfPassWriteIndex: 2 * i, endOfPassWriteIndex: 2 * i + 1 } } : passInfo
  );
  const samples = [];
  for (let k = -warm; k < iterations; k++) {
    const before = t();
    const enc = device.createCommandEncoder();
    for (const pass of desc) encode(enc, pass);
    q.submit([enc.finish()]);
    await q.onSubmittedWorkDone();
    const wall = t() - before;
    let ns = null,
      passNS = null;
    if (stamp) {
      // Query resolve and readback are outside the synchronized submission measurement.
      const copy = device.createCommandEncoder();
      copy.resolveQuerySet(qs, 0, 2 * batch, resolved, 0);
      copy.copyBufferToBuffer(resolved, 0, read, 0, batch * 16);
      q.submit([copy.finish()]);
      await read.mapAsync(GPUMapMode.READ);
      const ticks = new BigUint64Array(read.getMappedRange());
      ns = Number(ticks[ticks.length - 1] - ticks[0]);
      passNS = Array.from({ length: batch }, (_, i) => Number(ticks[2 * i + 1] - ticks[2 * i]));
      if (ns <= 0 || passNS.some((v) => v < 0)) throw Error("nonmonotonic timestamps");
      read.unmap();
    }
    if (k >= 0) samples.push({ wall, ns, passNS });
  }
  const last = await pixels();
  const validation = await device.popErrorScope();
  if (validation || errors.length) throw Error(validation?.message || errors.join(","));
  device.destroy();
  return {
    gpu: adapter.info.vendor + " " + adapter.info.architecture,
    stamp,
    isolated: crossOriginIsolated,
    triangles: count,
    draws: list.length,
    resident,
    startup,
    batch,
    warm,
    iterations,
    samples,
    first,
    last,
  };
}
(async () => {
  for (const [group, id] of trials) await trial(group, id);
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
