// Node 24. No live site. Generate the sky independently, then launch the ordinary cliff replay.
import { buildDay } from "./day.mjs";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { shaders } from "./stage.mjs";
const [source, out, which = "6", mode] = process.argv.slice(2);
const phase = Number(which);
const { cover, dome, blur } = shaders(phase);
assert(path.isAbsolute(source) && path.isAbsolute(out) && !out.toLowerCase().startsWith(process.cwd().toLowerCase()));
assert([undefined, "--inputs", "--check", "--atlas"].includes(mode));
const require = createRequire(import.meta.url);
const read = (root, file) => fs.readFileSync(path.join(root, file));
const digest = (b) => createHash("sha256").update(b).digest("hex");
const bytes = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
const json = (x) => JSON.stringify(x, null, 2) + "\n";
const save = (dir, k, v) => fs.writeFileSync(path.join(dir, k), v, { flag: "wx" });
const input = JSON.parse(read(source, "inputs.json"));
assert.equal(input.frames.length, 4);
const env = input.frames[0].maps.envMap;
assert(env.w === 768 && env.h === 1024 && env.format === "rgba16float" && input.frames.every((f) => f.maps.envMap.hash === env.hash));
const { geometry, ...payload } = await buildDay(phase);
const body = {};
for (const [k, v] of Object.entries(payload)) body[k] = bytes(v);
const sourceBuffers = Object.fromEntries(Object.entries(body).map(([k, v]) => [k, digest(v)]));
const atlasPath = path.join(out, "lit");
const replay = "artwork/concepts/coastal-home/2026-12-30-lit-cliff/lit-shadow.cjs";
const limit = 1 / 1024;
const phi = (1 + Math.sqrt(5)) / 2,
  tau = 1 / phi;
const poles = [
  [-phi, tau, 0],
  [phi, tau, 0],
  [-tau, 0, phi],
  [tau, 0, phi],
  [0, phi, -tau],
  [0, phi, tau],
  [-1, 1, -1],
  [1, 1, -1],
  [-1, 1, 1],
  [1, 1, 1],
];
const sigmas = [0, 1 / 128, 1 / 64, 1 / 32, 1 / 16, 0.125, 0.215, 0.35, 0.446, 0.526, 0.582];
const levels = sigmas.map((sigma, i) => {
  const size = Math.max(256 >> i, 16);
  return { size, x: Math.max(0, i - 4) * 48, y: 4 * (256 - size), sigma };
});
function sweeps(first) {
  const passes = [];
  for (let i = 0; i < levels.length; i++) {
    const j = Math.max(0, i - 1);
    const sigma = i ? Math.sqrt(sigmas[i] ** 2 - sigmas[j] ** 2) : 0.04;
    // r164 carries the last pole into the next capture's preliminary blur.
    const axis = i ? poles[10 - i] : first ? [0, 1, 0] : poles[0];
    for (const lat of [1, 0]) {
      const from = levels[lat ? j : i],
        to = levels[i],
        d = Math.PI / (2 * (from.size - 1)),
        p = sigma / d;
      const n = 1 + Math.floor(3 * p);
      assert(n <= 20);
      const w = Array.from({ length: 20 }, (_, k) => Math.exp(-0.5 * (k / p) ** 2));
      const total = 1 + 2 * w.slice(1, n).reduce((a, b) => a + b, 0);
      const buffer = new Float32Array(32);
      new Uint32Array(buffer.buffer).set([from.size, to.size, from.x, to.x, from.y, to.y, n, lat]);
      buffer.set([...axis, d, ...w.map((x) => x / total)], 8);
      passes.push({ lat, size: to.size, block: [...new Uint32Array(buffer.buffer)] });
    }
  }
  return passes;
}

async function gpu({ phase, cover, dome, blur, schedule }) {
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: "high-performance" });
  if (!adapter || adapter.info.isFallbackAdapter) throw Error("Hardware GPU required");
  const device = await adapter.requestDevice();
  const info = adapter.info.vendor + " " + adapter.info.architecture,
    queue = device.queue;
  device.addEventListener("uncapturederror", (e) => console.error(e.error.message));
  const tex = (width, height, format = "rgba16float") =>
    device.createTexture({
      format,
      size: [width, height],
      usage:
        GPUTextureUsage.RENDER_ATTACHMENT |
        GPUTextureUsage.TEXTURE_BINDING |
        GPUTextureUsage.STORAGE_BINDING |
        GPUTextureUsage.COPY_SRC |
        GPUTextureUsage.COPY_DST,
    });
  const get = async (key) => {
    const r = await fetch(key);
    if (!r.ok) throw Error(key);
    return r.arrayBuffer();
  };
  const write = (v, buf) => queue.writeBuffer(buf, 0, v);
  const buffer = (arr) => {
    const b = device.createBuffer({ size: arr.byteLength, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    write(arr, b);
    return { buffer: b };
  };
  const field = async (name, w, h) => {
    const t = tex(w, h);
    queue.writeTexture({ texture: t }, await get(name), { bytesPerRow: w * 8 }, [w, h]);
    return t.createView();
  };
  async function pipeline(src, entryPoint) {
    const module = device.createShaderModule({ code: src });
    const err = (await module.getCompilationInfo()).messages.filter((m) => m.type === "error");
    if (err.length) throw Error(entryPoint + " " + err.map((m) => m.lineNum + ":" + m.message).join("\n"));
    return device.createComputePipelineAsync({ layout: "auto", compute: { module, entryPoint } });
  }
  let filter, pg;
  if (phase === 6) {
    const pm = device.createShaderModule({ code: blur });
    const infoPM = (await pm.getCompilationInfo()).messages.filter((m) => m.type === "error");
    if (infoPM.length) throw Error(infoPM.map((m) => m.lineNum + ":" + m.message).join("\n"));
    filter = await device.createRenderPipelineAsync({
      layout: "auto",
      vertex: {
        module: pm,
        entryPoint: "plane",
        buffers: [
          {
            arrayStride: 20,
            attributes: [
              { shaderLocation: 0, offset: 0, format: "float32x2" },
              { shaderLocation: 1, offset: 8, format: "float32x2" },
              { shaderLocation: 2, offset: 16, format: "float32" },
            ],
          },
        ],
      },
      fragment: { module: pm, entryPoint: "sweep", targets: [{ format: "rgba16float" }] },
    });
    pg = await sphereData("planes", GPUBufferUsage.VERTEX);
  } else filter = await pipeline(blur, "sweep");
  async function sphereData(name, usage) {
    const arr = await get(name),
      b = device.createBuffer({ size: arr.byteLength, usage: usage | GPUBufferUsage.COPY_DST });
    queue.writeBuffer(b, 0, arr);
    return b;
  }

  let sky, renderDome;
  if (phase >= 4) {
    const shell = device.createShaderModule({ code: dome });
    const messages = (await shell.getCompilationInfo()).messages.filter((m) => m.type === "error");
    if (messages.length) throw Error(messages.map((m) => m.lineNum + ":" + m.message).join("\n"));
    sky = await device.createRenderPipelineAsync({
      layout: "auto",
      vertex: {
        module: shell,
        entryPoint: "sphere",
        buffers: [{ arrayStride: 12, attributes: [{ shaderLocation: 0, offset: 0, format: "float32x3" }] }],
      },
      fragment: { module: shell, entryPoint: "dome", targets: [{ format: "rgba16float" }] },
      primitive: { cullMode: "none" },
    });
    const face = new Float32Array(await get("faces"));
    const view = Array.from({ length: 6 }, (_, i) => buffer(face.slice(i * 32, (i + 1) * 32)));
    const vertices = await sphereData("vertices", GPUBufferUsage.VERTEX),
      indices = await sphereData("indices", GPUBufferUsage.INDEX);
    renderDome = function (enc, resources, a) {
      const pass = enc.beginRenderPass({ colorAttachments: [{ view: a.createView(), loadOp: "clear", clearValue: [0, 0, 0, 0], storeOp: "store" }] });
      pass.setPipeline(sky);
      pass.setVertexBuffer(0, vertices);
      pass.setIndexBuffer(indices, "uint32");
      for (let i = 0; i < 6; i++) {
        const bind = device.createBindGroup({
          layout: sky.getBindGroupLayout(0),
          entries: [...resources, view[i]].map((resource, binding) => ({ resource, binding })),
        });
        pass.setViewport((i % 3) * 256, i < 3 ? 0 : 256, 256, 256, 0, 1);
        pass.setScissorRect((i % 3) * 256, i < 3 ? 0 : 256, 256, 256);
        pass.setBindGroup(0, bind);
        pass.drawIndexed(indices.size / 4);
      }
      pass.end();
    };
  } else sky = await pipeline(dome, "dome");
  const sampler = device.createSampler({ minFilter: "linear", magFilter: "linear" });
  let near;
  if (phase === 1) near = [await field("ground", 640, 464), await field("canopy", 640, 464)];
  else {
    const module = device.createShaderModule({ code: cover });
    const pipe = await device.createRenderPipelineAsync({
      layout: "auto",
      vertex: { module, entryPoint: "canopy", buffers: [{ arrayStride: 16, attributes: [{ shaderLocation: 0, offset: 0, format: "float32x4" }] }] },
      fragment: { module, entryPoint: "highest", targets: [{ format: "rgba16float" }] },
      depthStencil: { format: "depth24plus", depthWriteEnabled: true, depthCompare: "less-equal" },
    });
    const project = buffer(new Float32Array(await get("project")));
    const bind = device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: project }] });
    const depth = device.createTexture({ size: [640, 464], format: "depth24plus", usage: GPUTextureUsage.RENDER_ATTACHMENT });
    async function overhead(name) {
      const view = device
        .createTexture({ size: [640, 464], format: "rgba16float", usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING })
        .createView();
      async function upload(file, role) {
        const data = await get(file);
        const b = device.createBuffer({ size: data.byteLength, usage: role | GPUBufferUsage.COPY_DST });
        queue.writeBuffer(b, 0, data);
        return b;
      }
      const v = await upload(name, GPUBufferUsage.VERTEX),
        i = await upload(name + "Index", GPUBufferUsage.INDEX);
      const enc = device.createCommandEncoder();
      const pass = enc.beginRenderPass({
        colorAttachments: [{ view, loadOp: "clear", clearValue: [0, 0, 0, 0], storeOp: "store" }],
        depthStencilAttachment: { view: depth.createView(), depthClearValue: 1, depthLoadOp: "clear", depthStoreOp: "discard" },
      });
      pass.setPipeline(pipe);
      pass.setBindGroup(0, bind);
      pass.setVertexBuffer(0, v);
      pass.setIndexBuffer(i, "uint32");
      pass.drawIndexed(i.size / 4);
      pass.end();
      queue.submit([enc.finish()]);
      return view;
    }

    near = [await overhead("ground"), await overhead("canopy")];
  }
  const inputs = [sampler, await field("sky", 192, 108), ...near, await field("region", 320, 320)];
  const params = new Float32Array(await get("params"));
  const size = 768 * 1024 * 8;
  const download = device.createBuffer({ size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  const draw = (enc, pipe, resources, n) => {
    const bind = device.createBindGroup({
      layout: pipe.getBindGroupLayout(0),
      entries: resources.map((resource, binding) => ({ binding, resource })),
    });
    const pass = enc.beginComputePass();
    pass.setPipeline(pipe);
    pass.setBindGroup(0, bind);
    pass.dispatchWorkgroups((n * 3) / 8, (n * 2) / 8);
    pass.end();
  };
  for (const name of ["atlas", "noLand", "repeat"]) {
    const a = tex(768, 1024),
      b = tex(768, 1024);
    const enc = device.createCommandEncoder();
    const p = params.slice();
    if (name === "noLand") p[37] = 0;

    if (phase < 4) draw(enc, sky, [buffer(p), ...inputs, a.createView()], 256);
    else renderDome(enc, [buffer(p), ...inputs], a);
    if (phase < 6) {
      for (const { size, lat, block } of schedule) {
        draw(enc, filter, [buffer(new Uint32Array(block)), sampler, (lat ? a : b).createView(), (lat ? b : a).createView()], size);
      }
    } else
      for (const [i, { size, lat, block }] of schedule.entries()) {
        const resources = [buffer(new Uint32Array(block)), sampler, (lat ? a : b).createView()];
        const bind = device.createBindGroup({
          layout: filter.getBindGroupLayout(0),
          entries: resources.map((resource, binding) => ({ binding, resource })),
        });
        const pass = enc.beginRenderPass({ colorAttachments: [{ view: (lat ? b : a).createView(), loadOp: "load", storeOp: "store" }] });
        pass.setPipeline(filter);
        pass.setBindGroup(0, bind);
        pass.setVertexBuffer(0, pg);
        pass.setViewport(block[3], block[5], 3 * size, 2 * size, 0, 1);
        pass.setScissorRect(block[3], block[5], 3 * size, 2 * size);
        pass.draw(36, 1, Math.floor(i / 2) * 36);
        pass.end();
      }
    enc.copyTextureToBuffer({ texture: a }, { buffer: download, bytesPerRow: 768 * 8 }, [768, 1024]);
    queue.submit([enc.finish()]);
    await download.mapAsync(GPUMapMode.READ);
    const data = download.getMappedRange().slice(0);
    download.unmap();
    for (let offset = 0; offset < size; offset += 2097152) {
      const r = await fetch(name, { method: "POST", body: data.slice(offset, offset + 2097152) });
      if (!r.ok) throw Error("Failed transfer");
    }
    a.destroy();
    b.destroy();
  }
  device.destroy();
  return info;
}
async function produce() {
  const { chromium } = require(require.resolve("playwright", { paths: [process.cwd()] }));
  const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const page = await browser.newPage();
    const files = { atlas: [], noLand: [], repeat: [] },
      errors = [],
      base = "http://127.0.0.1/";
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    await page.route("**/*", (r) => {
      const name = r.request().url().slice(base.length);
      if (!name) return r.fulfill({ body: '<!doctype html><link rel="icon" href="data:,">', contentType: "text/html" });
      if (Object.hasOwn(body, name)) return r.fulfill({ body: body[name], contentType: "application/octet-stream" });
      if (Object.hasOwn(files, name)) {
        files[name].push(r.request().postDataBuffer());
        return r.fulfill({ status: 204 });
      }
      return r.abort();
    });
    await page.goto(base);
    const hardware = await page.evaluate(gpu, { phase, cover, dome, blur, schedule: sweeps(false) });
    assert.match(hardware, /nvidia/i);
    assert.deepEqual(errors, []);
    for (const [k, v] of Object.entries(files)) {
      const b = Buffer.concat(v);
      assert.equal(b.length, 768 * 1024 * 8);
      save(out, k, b);
    }
    save(out, "hardware.json", json({ hardware, browser: browser.version() }));
  } finally {
    await browser.close();
  }
}
function scoreSky() {
  const actual = read(out, "atlas"),
    control = read(out, "noLand"),
    repeat = read(out, "repeat"),
    oracle = read(source, "0-" + env.file + ".bin");
  assert.equal(digest(oracle), env.hash);
  assert.equal(actual.length, 768 * 1024 * 8);
  assert(actual.equals(repeat));
  const [a, b, c] = [oracle, actual, control].map((buf) => new Float16Array(buf.buffer, buf.byteOffset, buf.length / 2));
  const stats = () => ({ n: 0, over: 0, peak: 0, alpha: 0, noLandOver: 0, noLandPeak: 0, absolute: 0 });
  const summary = {
    ...JSON.parse(read(out, "hardware.json")),
    limit,
    sourceBuffers,
    geometry,
    ...(cover ? { cover: digest(cover) } : {}),
    dome: digest(dome),
    blur: digest(blur),
    sweeps: digest(json(sweeps(false))),
    atlas: digest(actual),
    repeat: digest(repeat),
    control: digest(control),
    reference: env.hash,
    total: stats(),
    top: stats(),
    layers: [],
  };
  for (const [i, level] of levels.entries()) {
    const { x, y, size } = level;
    const layer = { ...level, mip: 8 - i, ...stats() };
    for (let v = 0; v < size * 2; v++)
      for (let u = 0; u < size * 3; u++) {
        const idx = 4 * ((y + v) * 768 + x + u);
        const err = (q) => Math.max(Math.abs(a[idx] - q[idx]), Math.abs(a[idx + 1] - q[idx + 1]), Math.abs(a[idx + 2] - q[idx + 2]));
        const d = err(b),
          n = err(c);
        assert(Number.isFinite(d + n));
        const sample = (s) => {
          s.n++;
          s.alpha += Number(a[idx + 3] !== b[idx + 3]);
          s.over += Number(d > limit);
          s.noLandOver += Number(n > limit);
          s.peak = Math.max(s.peak, d);
          s.noLandPeak = Math.max(s.noLandPeak, n);
          s.absolute += d;
        };
        sample(layer);
        sample(summary.total);
        // At level zero, each of the two sigma=.04 sweeps reaches at most
        // 19*pi/(2*255) rad. With two bilinear footprints, this cap remains above y=.6.
        if (i === 0 && u >= size && u < size * 2 && v < size && Math.hypot(u - 1.5 * size + 0.5, v - 0.5 * size + 0.5) <= size / 6)
          sample(summary.top);
      }
    summary.layers.push(layer);
  }
  console.log("Sky cap", summary.top, "all levels", summary.total);
  if (mode === "--check") assert.deepEqual(summary, JSON.parse(read(out, "atlas.json")));
  else save(out, "atlas.json", json(summary));
  return summary;
}
function substitute() {
  const map = read(out, "atlas"),
    m = structuredClone(input);
  fs.mkdirSync(atlasPath);
  const copy = (file) => fs.copyFileSync(path.join(source, file), path.join(atlasPath, file), fs.constants.COPYFILE_EXCL);
  for (const name of Object.keys(m.assets)) copy(name + ".bin");
  for (const [i, frame] of m.frames.entries()) {
    for (const [k, v] of Object.entries(frame.maps)) {
      const file = i + "-" + v.file + ".bin";
      if (k === "envMap") {
        v.hash = digest(map);
        save(atlasPath, file, map);
      } else copy(file);
    }
    copy(i + "-gl-lit");
  }
  save(atlasPath, "inputs.json", json(m));
}
if (mode === "--inputs") {
  console.log({ geometry, sourceBuffers, sweeps: sweeps(false).length, files: Object.keys(input.assets).length });
  for (const file of Object.keys(input.assets)) assert.equal(digest(read(source, file + ".bin")), input.assets[file].hash);
  process.exit(0);
}
if (mode !== "--check") {
  fs.mkdirSync(out);
  await produce();
}
const summary = scoreSky();
if (mode !== "--atlas") {
  if (mode !== "--check") substitute();
  const result = spawnSync(process.execPath, [replay, atlasPath, mode === "--check" ? "--check" : "--replay"], {
    stdio: "inherit",
    env: { ...process.env, CLIFF_WIDTH: String(input.frames[0].w) },
  });
  if (result.status !== 0) process.exitCode = 1;
}
if (summary.total.over || summary.total.alpha || summary.total.noLandOver < 100) {
  console.log("Full atlas check failed, keep the existing renderer");
  process.exitCode = 1;
}
