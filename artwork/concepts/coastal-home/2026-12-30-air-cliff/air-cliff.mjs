// Run from site root. HTML, source, data and results all stay in Playwright routes.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { airUniforms } from "../2026-12-30-air-analytic/air.mjs";

const [input, out, mode] = process.argv.slice(2);
assert(path.isAbsolute(input) && path.isAbsolute(out) && !out.toLowerCase().startsWith(process.cwd().toLowerCase()));
assert(mode === undefined || mode === "--check" || mode === "--inputs");
const hash = (b) => createHash("sha256").update(b).digest("hex");
const read = (dir, file) => fs.readFileSync(path.join(dir, file));
const save = (file, b) => fs.writeFileSync(path.join(out, file), b, { flag: "wx" });
const json = (x) => JSON.stringify(x, null, 2) + "\n";
const metadata = JSON.parse(read(input, "inputs.json"));
const upstream = JSON.parse(read(input, "score.json"));
const { frames } = metadata;
assert(frames.length === 4 && upstream.frames.length === 4);
assert.equal(upstream.limit, 1 / 1024);
assert.equal(upstream.depthLimit, 1e-5);
const { w, h } = frames[0],
  pixels = w * h;
assert(w >= 640 && w <= 3840 && h === (w * 9) / 16 && w % 8 === 0 && h % 8 === 0);
const fields = (i, name) => {
  const b = read(input, i + "-" + name);
  assert.equal(b.length, pixels * (name.endsWith("depth") ? 4 : 16));
  assert.equal(hash(b), upstream.frames[i].hashes[name]);
  const f = new Float32Array(b.buffer, b.byteOffset, b.length / 4);
  assert(f.every(Number.isFinite));
  return f;
};
// A second capture can supply linear RGB from the lit rock, using the same
// depth fields. Refuse a different scene, a stale shadow or a shifted pixel.
const lit = process.env.CLIFF_LIGHT;
if (lit) {
  assert(path.isAbsolute(lit));
  const other = JSON.parse(read(lit, "inputs.json"));
  const scored = JSON.parse(read(lit, "score.json"));
  assert.equal(scored.threshold, upstream.limit);
  assert.equal(scored.failed, false);
  assert.equal(scored.reports.length, frames.length);
  assert.equal(other.browser, metadata.browser);
  assert.deepEqual(other.assets, metadata.assets);
  for (const [i, f] of frames.entries()) {
    const l = other.frames[i];
    const reported = scored.reports[i];
    assert.equal(reported.idMismatch + reported.skyMismatch + reported.total.over, 0);
    assert.equal(reported.total.n, upstream.frames[i].covered);
    for (const key of ["w", "h", "seconds", "fov", "gpu"]) assert.equal(l[key], f[key]);
    for (const key of ["eye", "view", "proj"]) assert(f[key].every((v, j) => Math.abs(v - l[key][j]) < 1e-12));
    for (const [j, draw] of f.draws.entries()) {
      for (const key of ["key", "id", "model", "count", "flags", "diffuse", "roughness", "ccw"]) assert.deepEqual(draw[key], l.draws[j][key]);
    }
    const map = l.maps["directionalShadowMap[0]"];
    const b = read(lit, i + "-" + map.file + ".bin");
    assert.equal(hash(b), map.hash);
    assert.equal(b.length, 4 * map.w * map.h);
    assert(b.some((v) => v !== 255));
    assert.equal(hash(read(lit, i + "-gl-depth")), upstream.frames[i].hashes["gl-depth"]);
    if (i === 3) assert.equal(map.hash, other.frames[2].maps["directionalShadowMap[0]"].hash);
  }
}
function colorField(i, engine) {
  const a = fields(i, engine + "-albedo");
  if (!lit) return a;
  const b = read(lit, i + "-" + engine + "-lit");
  assert.equal(b.length, a.byteLength);
  const v = new Float32Array(b.buffer, b.byteOffset, b.length / 4);
  assert(v.every(Number.isFinite));
  for (let j = 3; j < v.length; j += 4) assert.equal(v[j], a[j]);
  return v;
}
const asBytes = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
const uniforms = frames.map((f) => airUniforms(f));
const tones = [
  [0, 0, 0],
  [0.25, 0.125, 0.0625],
  [0.625, 0.5, 0.375],
];
// Preserve the draw ID in alpha for every pixel, including uncovered background.
function pack(source, control) {
  const a = new Float16Array(source);
  if (control) for (let j = 0; j < pixels; j++) if (a[4 * j + 3]) a.set(tones[j % tones.length], 4 * j);
  return a;
}
function auditInputs() {
  for (const [i, f] of frames.entries()) {
    const u = uniforms[i];
    assert.deepEqual([f.w, f.h], [w, h]);
    assert(Math.abs(f.eye[0] - (-11.8569 + 0.2 * Math.min(i, 2))) < 0.00001 && f.fov === 38);
    assert(Math.abs(f.eye[1] - 17.15754) < 0.00001 && Math.abs(f.eye[2] + 44.6136) < 0.00001);
    for (const engine of ["gl", "gpu"]) {
      const a = colorField(i, engine),
        d = fields(i, engine + "-depth");
      const s = fields(i, engine + "-surface");
      for (let j = 0; j < pixels; j++) {
        const id = a[4 * j + 3];
        assert(Number.isInteger(id) && id >= 0 && id <= 8 && d[j] >= 0 && d[j] <= 1);
        assert.equal(!!id, d[j] < 1);
      }
    }
    console.log(i, "input pixels", pixels, "original failures", upstream.frames[i].failed, "air", hash(asBytes(u)).slice(0, 12));
  }
  assert.deepEqual(uniforms[2], uniforms[3]);
}
const shader =
  fs.readFileSync(new URL("../2026-12-30-air-analytic/air.wgsl", import.meta.url), "utf8").replaceAll("\r\n", "\n") +
  `
@group(0) @binding(1) var<storage,read> sourceRGBA:array<vec2u>;
@group(0) @binding(2) var<storage,read> sourceDepth:array<f32>;
@group(0) @binding(3) var<storage,read_write> resultRGBA:array<vec2u>;
@compute @workgroup_size(8,8)
fn main(@builtin(global_invocation_id) pixel:vec3u){
 let dims=vec2u(${w}u,${h}u);
 if(any(pixel.xy>=dims)){return;}
 let index=pixel.y*dims.x+pixel.x;
 let airPair=sourceRGBA[index];
 let color=vec4f(unpack2x16float(airPair.x),unpack2x16float(airPair.y));
 if(color.a==0.){resultRGBA[index]=airPair;return;}
 let uv=(vec2f(pixel.xy)+.5)/vec2f(dims);
 let outputColor=analyticHaze(color,uv,sourceDepth[index]);
 resultRGBA[index]=vec2u(pack2x16float(outputColor.rg),pack2x16float(outputColor.ba));
}`;

// Imported directly from the local scene. No replacement GLSL or supplied sky textures.
async function bootGL({ w, h }) {
  const T = await import("/assets/js/three.module.min.js");
  const { createAtmosphere } = await import("/assets/js/home-scene/atmosphere.mjs");
  const { createHaze } = await import("/assets/js/home-scene/haze.mjs");
  const { coastalDaylight } = await import("/assets/js/home-scene/daylight.mjs");
  const renderer = new T.WebGLRenderer({ antialias: false });
  const gl = renderer.getContext();
  if (!gl.getExtension("EXT_color_buffer_float")) throw Error("HDR attachment unsupported");
  const hardware = gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
  const atmosphere = createAtmosphere(renderer);
  const dateKey = "2026-06-21",
    minute = 900;
  const state = atmosphere.update({ daylight: coastalDaylight(dateKey, minute), dateKey, minute });
  const light = new T.DirectionalLight();
  light.position.fromArray(state.sun);
  const scene = new T.Scene();
  scene.fog = new T.Fog(0, 65, 180);
  const air = createHaze(atmosphere, scene, light);
  const target = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: false });
  const camera = new T.PerspectiveCamera(38, w / h, 0.05, 300);
  window.airDraw = async ({ view, proj }) => {
    camera.matrixWorldInverse.fromArray(view);
    camera.matrixWorld.copy(camera.matrixWorldInverse).invert();
    camera.projectionMatrix.fromArray(proj);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    const texture = new T.DataTexture(new Uint16Array(await window.loadAir("color")), w, h, T.RGBAFormat, T.HalfFloatType);
    const depthTexture = new T.DataTexture(new Float32Array(await window.loadAir("depth")), w, h, T.RedFormat, T.FloatType);
    texture.needsUpdate = depthTexture.needsUpdate = true;
    air.prepare(camera, true);
    air.pass.render(renderer, target, { texture, depthTexture });
    air.restore();
    const bytes = new Uint16Array(w * h * 4);
    renderer.readRenderTargetPixels(target, 0, 0, w, h, bytes);
    const e = air.evidence();
    if (e.volume.marching || e.crown || air.material.uniforms.sectionTone.value.w || e.dissolve[0] !== 180 || gl.getError() !== gl.NO_ERROR)
      throw Error("Unexpected reference branch or GL error");
    texture.dispose();
    depthTexture.dispose();
    await window.storeAir(new Uint8Array(bytes.buffer));
  };
  return { hardware, sun: state.sun, overcast: state.overcast, marine: state.marine, rain: state.weather.rain, sky: atmosphere.evidence().tables };
}

async function bootGPU({ w, h, shader }) {
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: "high-performance" });
  if (!adapter) throw Error("WebGPU unavailable");
  const device = await adapter.requestDevice();
  device.addEventListener("uncapturederror", (e) => console.error(e.error.message));
  const mod = device.createShaderModule({ code: shader });
  const errors = (await mod.getCompilationInfo()).messages.filter((m) => m.type === "error");
  if (errors.length) throw Error(errors.map((m) => m.lineNum + " " + m.message).join("\n"));
  const pipeline = await device.createComputePipelineAsync({ layout: "auto", compute: { module: mod, entryPoint: "main" } });
  const U = GPUBufferUsage,
    n = w * h * 8;
  const buffer = (size, usage) => device.createBuffer({ size, usage });
  const inputs = [buffer(6352, U.UNIFORM | U.COPY_DST), buffer(n, U.STORAGE | U.COPY_DST), buffer(n / 2, U.STORAGE | U.COPY_DST)];
  const out = buffer(n, U.STORAGE | U.COPY_SRC),
    read = buffer(n, U.MAP_READ | U.COPY_DST);
  const group = device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: [...inputs, out].map((buffer, binding) => ({ binding, resource: { buffer } })),
  });
  window.airDraw = async () => {
    for (const [i, name] of ["uniform", "color", "depth"].entries()) device.queue.writeBuffer(inputs[i], 0, await window.loadAir(name));
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginComputePass();
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, group);
    pass.dispatchWorkgroups(Math.ceil(w / 8), Math.ceil(h / 8));
    pass.end();
    encoder.copyBufferToBuffer(out, 0, read, 0, n);
    device.queue.submit([encoder.finish()]);
    await read.mapAsync(GPUMapMode.READ);
    const bytes = new Uint8Array(read.getMappedRange().slice(0));
    read.unmap();
    await window.storeAir(bytes);
  };
  return { hardware: adapter.info.vendor + " " + adapter.info.architecture };
}
async function render(browser, engine) {
  const page = await browser.newPage();
  const errors = [],
    sources = {};
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  let files, parts;
  const origin = "http://127.0.0.1";
  await page.route("**/*", async (r) => {
    const url = new URL(r.request().url());
    if (url.origin !== origin) return r.abort();
    const name = url.pathname;
    if (name === "/") return r.fulfill({ contentType: "text/html", body: '<!doctype html><link rel="icon" href="data:,">' });
    if (engine === "gl" && /^\/assets\/js\/[a-zA-Z0-9_./-]+\.m?js$/.test(name)) {
      const body = read(process.cwd(), name.slice(1)).toString().replaceAll("\r\n", "\n");
      sources[name] = hash(body);
      return r.fulfill({ body, contentType: "text/javascript" });
    }
    if (name === "/store" && r.request().method() === "POST") {
      parts.push(r.request().postDataBuffer());
      return r.fulfill({ status: 204 });
    }
    if (name.startsWith("/in/") && Object.hasOwn(files ?? {}, name.slice(4))) {
      return r.fulfill({ body: files[name.slice(4)], contentType: "application/octet-stream" });
    }
    errors.push(name);
    return r.abort();
  });
  await page.goto(origin + "/");
  await page.evaluate(() => {
    window.loadAir = async (name) => {
      const response = await fetch("/in/" + name);
      if (!response.ok) throw Error(name);
      return response.arrayBuffer();
    };
    window.storeAir = async (bytes) => {
      for (let j = 0; j < bytes.length; j += 4194304)
        if (!(await fetch("/store", { method: "POST", body: bytes.subarray(j, j + 4194304) })).ok) throw Error("store");
    };
  });
  const info = await page.evaluate(engine === "gl" ? bootGL : bootGPU, { w, h, shader: engine === "gpu" ? shader : undefined });
  assert.match(info.hardware, /nvidia/i);
  if (engine === "gl") {
    assert(info.overcast === 0 && info.marine === 0 && info.rain === 0);
    assert(info.sun.every((x, i) => Math.abs(x - uniforms[0][36 + i]) < 1e-6));
  }
  for (const [i, { view, proj }] of frames.entries()) {
    const color = colorField(i, engine),
      depth = asBytes(fields(i, engine + "-depth"));
    for (const control of [false, true]) {
      files = { color: asBytes(pack(color, control)), depth };
      if (engine === "gpu") files.uniform = asBytes(uniforms[i]);
      parts = [];
      await page.evaluate((f) => window.airDraw(f), engine === "gl" ? { view, proj } : null);
      assert.deepEqual(errors, []);
      const b = Buffer.concat(parts);
      assert.equal(b.length, pixels * 8);
      save(i + "-" + engine + (control ? "-tone" : "-air"), b);
      console.log(engine, i, control ? "tone" : "actual", hash(b).slice(0, 12));
    }
  }
  await page.close();
  assert.deepEqual(errors, []);
  return { ...info, sources };
}
function score() {
  const result = { render: JSON.parse(read(out, "render.json")), limit: 1 / 1024, frames: [], failures: [] };
  assert.equal(result.render.wgsl, hash(shader));
  const limit = result.limit;
  for (const [i, f] of frames.entries()) {
    const ref = upstream.frames[i];
    const r = {
      i,
      inputs: ref.hashes,
      uniform: hash(asBytes(uniforms[i])),
      hashes: {},
      covered: 0,
      ownershipMismatch: 0,
      depthOver: 0,
      peakDepth: 0,
      albedoOver: 0,
      normalOver: 0,
      roughOver: 0,
      upstreamFailed: 0,
      examples: [],
    };
    const pair = (key) => ["gl", "gpu"].map((e) => fields(i, e + "-" + key));
    const [gl, gpu] = pair("albedo"),
      [gz, wz] = pair("depth"),
      [gN, wN] = pair("surface");
    const diff = (a, b, k) => Math.max(Math.abs(a[k] - b[k]), Math.abs(a[k + 1] - b[k + 1]), Math.abs(a[k + 2] - b[k + 2]));
    for (let j = 0; j < pixels; j++) {
      const k = j * 4,
        id = gl[k + 3],
        test = gpu[k + 3];
      if (id || test) r.covered++;
      const d = Math.abs(gz[j] - wz[j]),
        a = diff(gl, gpu, k),
        n = diff(gN, wN, k),
        rough = Math.abs(gN[k + 3] - wN[k + 3]);
      r.ownershipMismatch += +(id !== test);
      r.depthOver += +(d > upstream.depthLimit);
      r.peakDepth = Math.max(r.peakDepth, d);
      r.albedoOver += +(a > limit);
      r.normalOver += +(n > limit);
      r.roughOver += +(rough > limit);
      if (id !== test || a > limit || n > limit || rough > limit || d > upstream.depthLimit) r.upstreamFailed++;
    }
    assert.equal(r.upstreamFailed, ref.failed);
    if (r.upstreamFailed) result.failures.push("upstream " + i);
    const [sourceGL, sourceGPU] = lit ? ["gl", "gpu"].map((e) => colorField(i, e)) : [gl, gpu];
    if (lit) {
      r.lighting = [hash(asBytes(sourceGL)), hash(asBytes(sourceGPU))];
      let over = 0;
      for (let k = 0; k < sourceGL.length; k += 4) over += +(diff(sourceGL, sourceGPU, k) > limit);
      assert.equal(over, 0);
      if (i === 3) assert.deepEqual(r.lighting, result.frames[2].lighting);
    }
    for (const key of ["air", "tone"]) {
      const [x, y] = ["gl", "gpu"].map((e) => {
        const name = e + "-" + key,
          b = read(out, i + "-" + name);
        assert.equal(b.length, pixels * 8);
        r.hashes[name] = hash(b);
        return new Float16Array(b.buffer, b.byteOffset, b.length / 2);
      });
      const gx = pack(sourceGL, key === "tone"),
        gy = pack(sourceGPU, key === "tone");
      const s = (r[key] = { peak: 0, changed: 0, over: 0, alphaChanges: 0, unsupported: 0, glBypassOver: 0, gpuBypassOver: 0 });
      for (let j = 0; j < pixels; j++) {
        const k = 4 * j;
        if (!gl[k + 3] && !gpu[k + 3]) continue;
        const d = diff(x, y, k);
        assert(Number.isFinite(d));
        const alpha = x[k + 3] !== gx[k + 3] || y[k + 3] !== gy[k + 3] || x[k + 3] !== y[k + 3];
        s.alphaChanges += +alpha;
        s.unsupported += +(x[k + 3] < 0 || y[k + 3] < 0);
        s.peak = Math.max(s.peak, d);
        s.changed += +(d > 0);
        s.over += +(d > limit);
        s.glBypassOver += +(diff(x, gx, k) > limit);
        s.gpuBypassOver += +(diff(y, gy, k) > limit);
        if ((d > limit || alpha) && r.examples.length < 12)
          r.examples.push({
            key,
            x: j % w,
            y: Math.floor(j / w),
            d,
            gl: [...x.slice(k, k + 4)],
            gpu: [...y.slice(k, k + 4)],
            albedo: diff(gl, gpu, k),
          });
      }
      if (s.over || s.alphaChanges || s.unsupported || Math.min(s.glBypassOver, s.gpuBypassOver) <= 100) result.failures.push(key + " " + i);
    }
    if (i === 3) {
      const p = result.frames[2];
      if (r.uniform !== p.uniform || json(r.hashes) !== json(p.hashes) || json(r.inputs) !== json(p.inputs)) result.failures.push("repeat");
    } else if (i && Object.keys(r.hashes).some((key) => r.hashes[key] === result.frames[i - 1].hashes[key])) result.failures.push("motion " + i);
    console.log("pose", i, "covered", r.covered, "input fail", r.upstreamFailed, "air", r.air, "tone", r.tone);
    result.frames.push(r);
  }
  if (mode === "--check") assert.deepEqual(result, JSON.parse(read(out, "score.json")));
  else save("score.json", json(result));
  assert.deepEqual(result.failures, []);
}
auditInputs();
if (mode === "--inputs") process.exit(0);
if (mode !== "--check") {
  fs.mkdirSync(out);
  const require = createRequire(import.meta.url);
  const { chromium } = require(require.resolve("playwright", { paths: [process.cwd()] }));
  const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const gl = await render(browser, "gl");
    const gpu = await render(browser, "gpu");
    save("render.json", json({ gl, gpu, browser: browser.version(), wgsl: hash(shader), source: metadata.source, cliffShader: upstream.shader }));
  } finally {
    await browser.close();
  }
}
score();
