const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const hash = (bytes) => require("node:crypto").createHash("sha256").update(bytes).digest("hex");
const source = fs.readFileSync(path.join(__dirname, "shadow.wgsl"), "utf8").replace(/^\ufeff/, "");
const fields = ["packets", "lookup", "matrices", "attributes", "positions", "indices"];

// All offsets use f32/u32 words except the aligned matrix table and vertex byte offsets.
// Multiple render groups or shared instances re-use the same source buffer contents.
function stage(dir, { w, h, draws }) {
  const list = {},
    size = {},
    seen = new Map(),
    commands = [],
    groups = {};
  for (const key of fields) {
    list[key] = [];
    size[key] = 0;
  }
  function add(key, b) {
    const offset = size[key];
    assert.equal(b.length % 4, 0);
    size[key] += b.length / 4;
    list[key].push(b);
    return offset;
  }
  function file(key, name, stride = 1, min = 1) {
    assert(name && path.basename(name) === name, "Missing or malformed " + key + " file " + name);
    if (!seen.has(name)) {
      const b = fs.readFileSync(path.join(dir, name));
      assert.equal(b.length % (4 * stride), 0, name);
      seen.set(name, { key, offset: add(key, b), n: b.length / (4 * stride) });
    }
    const r = seen.get(name);
    assert.equal(key, r.key);
    assert(r.n >= min, name + " is short");
    return r.offset;
  }
  for (const d of draws) {
    const u = d.uniforms || {},
      c = d.custom || "";
    const kind = ["static", "instance", "skin"].indexOf(d.kind);
    const code = ["", "flora", "plant", "sheer"].indexOf(c);
    assert(kind >= 0 && code >= 0 && d.id === commands.length + 1);
    assert(d.count % 3 === 0 && d.instances >= 1 && d.start >= 0);
    assert(
      !d.polygonOffset &&
        (!d.alphaTest || d.name === "Plate weights and standby keys") &&
        d.depthWrite !== false &&
        d.colorWrite !== false &&
        d.depthTest !== false &&
        (d.depthFunc ?? 3) === 3,
      "Unmodeled depth state for " + d.name
    );
    const position = 4 * file("positions", d.position, 3),
      n = seen.get(d.position).n;
    const firstIndex = file("indices", d.index, 1, d.start + d.count) + d.start;
    const geo = [0, 0, 0, 0],
      attr = [0, 0, 0, 0];
    if (kind === 1) geo[0] = file("matrices", d.instanceMatrix, 16, d.instances) / 16;
    if (kind === 2) {
      geo[1] = file("matrices", d.bones, 16) / 16;
      geo[2] = file("attributes", d.skinIndex, 4, n);
      geo[3] = file("attributes", d.skinWeight, 4, n);
      assert(d.bindMatrix && d.bindMatrixInverse);
    }
    if (c === "flora") {
      // A disabled UV attribute defaults to x/y = 0 in WebGL.
      attr[0] = d.uv ? file("attributes", d.uv, 2, n) : add("attributes", Buffer.alloc(n * 8));
      assert(d.model && u.floraSway);
    }
    if (c === "plant") {
      attr[0] = file("attributes", d.coastalPlantRoot, 3, n);
      attr[1] = file("attributes", d.coastalPlantWeight, 1, n);
      assert(d.model && u.coastalPlantPhase?.length === 6 && u.coastalPlantScale?.length === 6);
    }
    if (c === "flora" || c === "plant") assert(u.coastWindState && u.coastWindClock !== undefined);
    if (c === "sheer") {
      attr[0] = file("attributes", d.normal, 3, n);
      attr[1] = file("attributes", d.sheerTangent, 3, n);
      assert(d.normalMatrix && u.sheerYarn && u.sheerTransmission && u.sheerForward !== undefined && u.sheerShadowLeak !== undefined);
    }
    let base = 1;
    if (d.morphWeights?.some((x) => x !== 0)) {
      assert.equal(d.morphs.length, d.morphWeights.length);
      const active = [];
      d.morphWeights.forEach((x, i) => {
        if (x !== 0) active.push([file("attributes", d.morphs[i], 3, n), x]);
      });
      const records = Buffer.alloc(8 * active.length);
      active.forEach(([offset, x], j) => {
        records.writeUInt32LE(offset, j * 8);
        records.writeFloatLE(x, j * 8 + 4);
      });
      attr[2] = add("attributes", records);
      attr[3] = active.length;
      base = u.morphTargetBaseInfluence ?? (d.morphRelative ? 1 : 1 - d.morphWeights.reduce((a, b) => a + b, 0));
    }

    const firstInstance = add("lookup", Buffer.from(new Uint32Array(d.instances).fill(commands.length).buffer));
    const data = Buffer.alloc(148 * 4);
    new Uint32Array(data.buffer, data.byteOffset, 12).set([d.id, kind, code, firstInstance, ...geo, ...attr]);
    const f = new Float32Array(data.buffer, data.byteOffset, data.length / 4);
    let at = 12;
    function fill(n, items = []) {
      assert(items.length <= n && items.every(Number.isFinite), "Invalid packet in " + d.name + " at " + at + " " + items);
      f.set(items, at);
      at += n;
    }
    for (const matrix of [d.modelView, d.projection, d.model, d.bindMatrix, d.bindMatrixInverse]) fill(16, matrix);
    for (let j = 0; j < 9; j += 3) fill(4, d.normalMatrix?.slice(j, j + 3));
    fill(4, u.coastWindState);
    fill(4, u.floraSway);
    fill(4, [
      c === "sheer" ? Number(d.parallel || u.isOrthographic) : (u.coastWindClock ?? 0),
      u.coastalPlantCompliance ?? 0,
      u.coastalPlantEnabled ?? 0,
      u.coastalPlantLag ?? 0,
    ]);
    fill(4, [...(u.coastalWindMean || [0, 0, 0]), u.coastalWindGust ?? 0]);
    fill(4, u.coastalPlantExposure);
    fill(8, u.coastalPlantPhase);
    fill(8, u.coastalPlantScale);
    fill(4, [...(u.sheerYarn || [0, 0]), u.sheerForward ?? 0, u.sheerShadowLeak ?? 0]);
    fill(4, [...(u.sheerTransmission || [0, 0, 0]), base]);
    assert.equal(at, f.length);
    add("packets", data);
    // All single-sided Three draws cull back faces. BackSide and negative determinants
    // affect FRONT_FACE. Y inversion compensates for the bottom-first native readback.
    const ccw = d.ccw ?? (d.side === 1) === Boolean(d.negative);
    const pipeline = (d.cull ?? d.side !== 2) ? (ccw ? "cw" : "ccw") : "none";
    commands.push({ cutout: !!d.alphaTest, pipeline, position, firstIndex, count: d.count, instances: d.instances, firstInstance });
    const key = [d.shader, d.kind, c, d.morphWeights?.some((x) => x !== 0) ? "morph" : ""].filter((x) => x !== "").join("/");
    const group = (groups[key] ??= { draws: 0, triangles: 0 });
    group.draws++;
    group.triangles += (d.count / 3) * d.instances;
  }
  const blobs = {};
  for (const key of fields) blobs[key] = list[key].length ? Buffer.concat(list[key]) : Buffer.alloc(64);
  return { w, h, groups, commands, blobs };
}
// Deliberately no access to native GL pixels in the isolated rendering page.
async function render({ w, h, commands, source, fields, mode }) {
  const format = mode === "default" ? "depth24plus" : mode === "stencil" ? "depth24plus-stencil8" : "depth32float";
  // Depth-only controls distinguish the rasterizer test from packing GL clip z/w into RGBA8.
  if (mode !== "manual") {
    source = source.replace(", @builtin(frag_depth) testZ: f32", "").replace(",q24(v.clip.z)", "");
  }
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: "high-performance" });
  if (!adapter || adapter.info.isFallbackAdapter) throw Error("Need hardware WebGPU");
  const device = await adapter.requestDevice();
  const issues = [];
  device.onuncapturederror = (e) => issues.push(e.error.message);
  device.pushErrorScope("validation");
  const module = device.createShaderModule({ code: source });
  const errors = (await module.getCompilationInfo()).messages.filter((m) => m.type === "error");
  if (errors.length) throw Error(errors.map((m) => m.lineNum + ":" + m.linePos + " " + m.message).join("\n"));
  const buffers = await Promise.all(
    fields.map(async (key, i) => {
      const b = await (await fetch("/" + key)).arrayBuffer();
      const usage = i < 4 ? GPUBufferUsage.STORAGE : i === 4 ? GPUBufferUsage.VERTEX : GPUBufferUsage.INDEX;
      const buf = device.createBuffer({ label: key, size: b.byteLength, usage, mappedAtCreation: true });
      new Uint8Array(buf.getMappedRange()).set(new Uint8Array(b));
      buf.unmap();
      return buf;
    })
  );
  const bgl = device.createBindGroupLayout({
    entries: [0, 1, 2, 3].map((binding) => ({
      binding,
      visibility: GPUShaderStage.VERTEX | (binding === 0 ? GPUShaderStage.FRAGMENT : 0),
      buffer: { type: "read-only-storage" },
    })),
  });
  const bind = device.createBindGroup({ layout: bgl, entries: [0, 1, 2, 3].map((binding) => ({ binding, resource: { buffer: buffers[binding] } })) });
  const layout = device.createPipelineLayout({ bindGroupLayouts: [bgl] });
  const size = [w, h],
    formats = ["rgba8unorm", "r32uint"];
  const pipelines = {};
  for (const key of new Set(commands.map((c) => c.pipeline))) {
    pipelines[key] = await device.createRenderPipelineAsync({
      layout,
      vertex: { module, entryPoint: "vs", buffers: [{ arrayStride: 12, attributes: [{ format: "float32x3", offset: 0, shaderLocation: 0 }] }] },
      primitive: { frontFace: key === "none" ? "cw" : key, cullMode: key === "none" ? "none" : "back" },
      depthStencil: { format, depthWriteEnabled: true, depthCompare: "less-equal" },
      fragment: { module, entryPoint: "fs", targets: formats.map((format) => ({ format })) },
    });
  }
  const textures = formats.map((format) =>
    device.createTexture({ size, format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC })
  );
  const depth = device.createTexture({ size, format, usage: GPUTextureUsage.RENDER_ATTACHMENT });
  const bytesPerRow = Math.ceil(w / 64) * 256;
  const stride = h * bytesPerRow;
  const read = device.createBuffer({ size: stride * 2, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
  async function record(exclude = -1) {
    const enc = device.createCommandEncoder();
    const pass = enc.beginRenderPass({
      colorAttachments: textures.map((t, j) => ({
        view: t.createView(),
        loadOp: "clear",
        storeOp: "store",
        clearValue: j ? [0, 0, 0, 0] : [1, 1, 1, 1],
      })),
      depthStencilAttachment: {
        view: depth.createView(),
        depthLoadOp: "clear",
        depthClearValue: 1,
        depthStoreOp: "store",
        ...(mode === "stencil" ? { stencilReadOnly: true } : {}),
      },
    });
    pass.setBindGroup(0, bind);
    pass.setIndexBuffer(buffers[5], "uint32");
    for (const [i, c] of commands.entries()) {
      if (i === exclude || (exclude === -2 && c.cutout)) continue;
      pass.setPipeline(pipelines[c.pipeline]);
      pass.setVertexBuffer(0, buffers[4], c.position);
      pass.drawIndexed(c.count, c.instances, c.firstIndex, 0, c.firstInstance);
    }
    pass.end();
    textures.forEach((texture, j) => enc.copyTextureToBuffer({ texture }, { buffer: read, offset: j * stride, bytesPerRow }, size));
    device.queue.submit([enc.finish()]);
    await read.mapAsync(GPUMapMode.READ);
    const bytes = new Uint8Array(read.getMappedRange());
    const arrays = [0, 1].map((j) => {
      const words = new Uint32Array(w * h);
      for (let y = 0; y < h; y++) words.set(new Uint32Array(bytes.buffer, j * stride + y * bytesPerRow, w), y * w);
      return words;
    });
    read.unmap();
    return arrays;
  }
  const [actual, owner] = await record();
  const [again, ownerAgain] = await record();
  const freq = new Uint32Array(commands.length + 1);
  let repeat = 0,
    ownerRepeat = 0,
    omit = 0;
  for (let i = 0; i < actual.length; i++) {
    if (actual[i] !== again[i]) repeat++;
    if (owner[i] !== ownerAgain[i]) ownerRepeat++;
    const id = owner[i];
    if (id >= freq.length) throw Error("Out-of-range owner");
    if (id && ++freq[id] > freq[omit]) omit = id;
  }
  const [none, emptyOwner] = await record(-2);
  let cutoutDelta = 0,
    cutoutOwnerDelta = 0;
  for (let i = 0; i < actual.length; i++) {
    if (none[i] !== actual[i]) cutoutDelta++;
    if (emptyOwner[i] !== owner[i]) cutoutOwnerDelta++;
  }
  const [control] = await record(omit - 1);
  let controlDelta = 0;
  for (let i = 0; i < actual.length; i++) if (control[i] !== actual[i]) controlDelta++;
  const err = await device.popErrorScope();
  if (err || issues.length) throw Error([err?.message, ...issues].join("\n"));
  for (const [key, a] of [
    ["gpu", actual],
    ["owner", owner],
  ]) {
    const result = await fetch("/" + key, { method: "POST", body: new Uint8Array(a.buffer) });
    if (!result.ok) throw Error("Transfer " + key);
  }
  return {
    vendor: adapter.info.vendor,
    architecture: adapter.info.architecture,
    repeat,
    ownerRepeat,
    cutoutDelta,
    cutoutOwnerDelta,
    omit,
    controlDelta,
  };
}

function compare(frame, a, b, o) {
  const { w, h, draws } = frame;
  for (const bin of [a, b, o]) assert.equal(bin.length, w * h * 4);
  const result = {
    pixels: w * h,
    native: hash(a),
    gpu: hash(b),
    occupied: 0,
    coverageDelta: 0,
    packedDelta: 0,
    d24Delta: 0,
    maxAbsolute: 0,
    beyond1D24: 0,
    byShader: {},
    worst: [],
  };
  const stats = draws.map((d) => ({ id: d.id, name: d.name, shader: d.shader, visible: 0, changed: 0, maxAbsolute: 0 }));
  const bg = { id: 0, name: "clear", shader: "clear", visible: 0, changed: 0, maxAbsolute: 0 };
  // RGBA8 reads as a little-endian u32 times 2^-32 in Three's unpackRGBAToDepth.
  // Derived D24 is an explicitly rounded comparison, not a GL depth attachment readback.
  const D24 = 16777215,
    d24 = (x) => Math.round((x * D24) / 4294967296);
  let sum = 0;
  for (let i = 0; i < a.length; i += 4) {
    const x = a.readUInt32LE(i),
      y = b.readUInt32LE(i),
      id = o.readUInt32LE(i);
    const q = id === 0 ? bg : stats[id - 1];
    q.visible++;
    const s = (result.byShader[q.shader] ??= { pixels: 0, changed: 0, d24: 0, maxAbsolute: 0 });
    s.pixels++;
    if (x !== 0xffffffff) result.occupied++;
    if (x === y) continue;
    if ((x === 0xffffffff) !== (y === 0xffffffff)) result.coverageDelta++;
    result.packedDelta++;
    q.changed++;
    s.changed++;
    const delta = Math.abs(x - y) / 4294967296,
      dist = Math.abs(d24(x) - d24(y));
    if (dist) {
      result.d24Delta++;
      s.d24++;
    }
    if (dist > 1) result.beyond1D24++;
    q.maxAbsolute = Math.max(q.maxAbsolute, delta);
    s.maxAbsolute = Math.max(s.maxAbsolute, delta);
    result.maxAbsolute = Math.max(result.maxAbsolute, delta);
    sum += delta;
    if (result.worst.length < 10 || result.worst.at(-1).delta < delta) {
      result.worst.push({ x: (i / 4) % w, y: Math.floor(i / (4 * w)), id, native: x, gpu: y, delta });
      result.worst.sort((a, b) => b.delta - a.delta);
      result.worst.length = Math.min(result.worst.length, 10);
    }
  }
  result.meanAbsolute = sum / result.pixels;
  result.changedOwners = [bg, ...stats].filter((x) => x.changed).sort((a, b) => b.changed - a.changed);
  return result;
}
async function main() {
  const [dir, output] = process.argv.slice(2);
  if (!dir || !output) throw Error("node replay.cjs <source> <out> [--check]");
  const files = fs
    .readdirSync(dir)
    .filter((f) => /^frame\d+\.json$/.test(f))
    .sort();
  assert(files.length > 0);
  const check = process.argv.includes("--check");
  let browser;
  try {
    if (!check) {
      fs.mkdirSync(output, { recursive: true });
      const { chromium } = require(require.resolve("playwright", { paths: [process.cwd()] }));
      browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
    }
    const modes = process.argv.includes("--test-depth") ? ["default", "stencil", "float", "manual"] : ["manual"];
    for (const mode of modes)
      for (const file of files) {
        const destination = modes.length === 1 ? output : path.join(output, mode);
        if (!check) fs.mkdirSync(destination, { recursive: true });
        console.log("Mode", mode);
        const index = Number(file.match(/\d+/)[0]);
        const frame = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
        const { w, h, groups, commands, blobs } = stage(dir, frame);
        console.log(file, w, h, groups);
        if (check) continue;
        const page = await browser.newPage(),
          outputs = {};
        await page.route("**/*", (route) => {
          const req = route.request(),
            url = new URL(req.url());
          if (url.origin !== "http://127.0.0.1:4179") return route.abort();
          const k = url.pathname.slice(1);
          if (k === "") return route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Depth only</title>" });
          if (fields.includes(k)) return route.fulfill({ contentType: "application/octet-stream", body: blobs[k] });
          if (["gpu", "owner"].includes(k) && req.method() === "POST") {
            outputs[k] = req.postDataBuffer();
            return route.fulfill({ status: 200, body: "ok" });
          }
          return route.abort();
        });
        await page.goto("http://127.0.0.1:4179/");
        const checks = await page.evaluate(render, { w, h, commands, source, fields, mode });
        await page.close();
        for (const k of ["gpu", "owner"]) fs.writeFileSync(path.join(destination, k + index + ".bin"), outputs[k]);
        const result = compare(frame, fs.readFileSync(path.join(dir, frame.reference)), outputs.gpu, outputs.owner);
        const pass =
          !result.packedDelta &&
          !checks.repeat &&
          !checks.ownerRepeat &&
          !checks.cutoutDelta &&
          !checks.cutoutOwnerDelta &&
          checks.controlDelta > 0 &&
          result.occupied > 0;
        const report = { mode, pass, checks, groups, ...result };
        fs.writeFileSync(path.join(destination, "report" + index + ".json"), JSON.stringify(report, null, 2) + "\n");
        console.log({ ...report, groups: undefined, worst: result.worst.slice(0, 2), changedOwners: result.changedOwners.slice(0, 3) });
        if (!pass) process.exitCode = 1;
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
module.exports = { stage, compare };
