// Run at repository root with the Docker preview up. The comparison stays in Playwright.
const { chromium } = require(require.resolve("playwright", { paths: [process.cwd()] }));
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const base = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080";
assert(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
const low = process.env.HORIZON === "1";
const out = path.resolve(process.env.OUT || ".jekyll-cache/visual-qa/pacific-display", low ? "sky" : ".");
fs.mkdirSync(out, { recursive: true });
const cameraEye = low ? [-11.8569, 1.9, -44.6136] : [-11.8569, 17.15754, -44.6136];
const filename = (w, k) => path.join(out, w + "-" + k);
const hash = (b) => createHash("sha256").update(b).digest("hex");
const captureOutput = (output, contact, THREE) => {
  const draw = output.render.bind(output);
  output.render = (renderer, write, read, ...rest) => {
    draw(renderer, write, read, ...rest);
    if (!window.keepOutput) return;
    window.keepOutput = false;
    try {
      const gl = renderer.getContext();
      const debug = gl.getExtension("WEBGL_debug_renderer_info");
      const width = read.width,
        height = read.height;
      if (!output.renderToScreen || gl.drawingBufferWidth !== width || gl.drawingBufferHeight !== height || gl.getError())
        throw new Error("Unexpected drawing target");
      if (read.texture.type !== THREE.HalfFloatType || read.texture.format !== THREE.RGBAFormat) throw new Error("Expected HDR");
      const byte = new Uint8Array(width * height * 4);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, byte);
      if (gl.getError()) throw new Error("Screen capture failed");
      const half = new Uint16Array(width * height * 4);
      renderer.readRenderTargetPixels(read, 0, 0, width, height, half);
      if (gl.getError() || !half.some((v) => v)) throw new Error("Linear capture failed");
      window.pixels = { half, byte };
      window.saved = {
        width,
        height,
        version: THREE.REVISION,
        renderer: debug && gl.getParameter(debug.UNMASKED_RENDERER_WEBGL),
        colorSpace: renderer.outputColorSpace,
        defines: output.material.defines,
        fragment: output.material.fragmentShader,
        exposure: renderer.toneMappingExposure,
        lift: output.uniforms.coastalShadowLift.value,
        contact: contact.enabled,
        linear: read.texture.minFilter === THREE.LinearFilter && read.texture.magFilter === THREE.LinearFilter,
        samples: read.samples,
      };
    } catch (e) {
      window.saved = { error: e.message };
    }
  };
};
const pose = () => {
  const eye = cameraEye,
    target = [3, low ? 2.7 : -0.2, -2.4];
  const [x, y, z] = eye.map((n, i) => n - target[i]);
  return { target, yaw: Math.atan2(x, z), pitch: Math.atan2(y, Math.hypot(x, z)), radius: Math.hypot(x, y, z), fov: 38, free: true };
};
async function capture(browser, width) {
  const height = (width * 9) / 16;
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: "reduce" });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.clock.setFixedTime(new Date(low ? "2026-06-21T19:40:00-07:00" : "2026-06-21T15:00:00-07:00"));
  await page.addInitScript(() => localStorage.setItem("coastal-home-visited", "1"));
  await page.route(/\/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
  const source = fs.readFileSync("assets/js/home-scene/realism.mjs", "utf8");
  const pin = "if (bloom) composer.addPass(bloom);";
  assert.equal(source.split(pin).length, 2);
  await page.route(/\/assets\/js\/home-scene\/realism\.mjs/, (r) =>
    r.fulfill({
      body: source.replace(pin, () => pin + "\n(" + captureOutput.toString() + ")(output, contact, THREE);"),
      contentType: "text/javascript",
    })
  );
  const pieces = { byte: [], half: [] };
  await page.route(base + "/__display/**", async (r) => {
    const id = new URL(r.request().url()).pathname.split("/").pop();
    pieces[id].push(r.request().postDataBuffer());
    await r.fulfill({ status: 204 });
  });
  await page.goto(base + "/?scene-lab=1&sound=0&look=realistic&quality=standard&resolution=fixed", { waitUntil: "domcontentloaded" });
  await page.locator("[data-home-desk-scene]").evaluate((e) => {
    e.dataset.avatar = "lizard";
  });
  await page.locator('[data-home-desk-mode="3d"]').click();
  const scene = page.locator("[data-home-desk-scene]");
  await scene.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 160000 });
  console.log("Home ready.", width);
  await page.locator("[data-world-fullscreen]").first().click();
  await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.labScene?.collisionGrid()?.ready, null, { timeout: 120000 });
  await page
    .locator('[data-world-room="outside"]')
    .first()
    .evaluate((b) => b.click());
  await page.waitForTimeout(1800);
  await scene.evaluate((e, v) => e.setLabCamera(v), pose());
  await page.waitForTimeout(3600);
  await scene.evaluate((e, v) => {
    window.keepOutput = true;
    e.setLabCamera(v);
  }, pose());
  await page.waitForFunction(() => window.saved, null, { timeout: 18000 });
  const meta = await scene.evaluate((e) => {
    const a = e.getSceneEvidence();
    return {
      ...window.saved,
      camera: a.camera,
      fov: a.cameraFov,
      triangles: a.triangles,
      avatar: a.avatarId,
      room: a.currentRoom,
      mirror: a.ecology.water.reflection,
    };
  });
  const { fragment, ...summary } = meta;
  console.log(summary, errors);
  assert(!meta.error && meta.width === width && meta.height === height && meta.linear);
  assert(
    meta.triangles > 100000 &&
      meta.lift === 0 &&
      !meta.contact &&
      meta.exposure > 0 &&
      meta.colorSpace === "srgb" &&
      "ACES_FILMIC_TONE_MAPPING" in meta.defines &&
      "SRGB_TRANSFER" in meta.defines
  );
  assert(/nvidia/i.test(meta.renderer) && meta.mirror.active && meta.mirror.captures > 0 && meta.room === "outside" && meta.avatar === "lizard");
  assert(meta.camera.every((v, i) => Math.abs(v - cameraEye[i]) < 0.0001) && meta.fov === 38);
  await page.evaluate(async () => {
    for (const [k, v] of Object.entries(window.pixels)) {
      const raw = new Uint8Array(v.buffer);
      for (let i = 0; i < raw.length; i += 4194304) {
        const sent = await fetch("/__display/" + k, { method: "POST", body: raw.subarray(i, i + 4194304) });
        if (!sent.ok) throw new Error(k);
      }
    }
  });
  assert.deepEqual(errors, []);
  for (const [id, a] of Object.entries(pieces)) {
    const data = Buffer.concat(a);
    assert.equal(data.length, width * height * (id === "byte" ? 4 : 8));
    meta[id + "Hash"] = hash(data);
    fs.writeFileSync(filename(width, id), data);
  }
  meta.low = low;
  meta.sourceHash = hash(source.replaceAll("\r\n", "\n"));
  fs.writeFileSync(filename(width, "meta.json"), JSON.stringify(meta, null, 2));
  await page.close();
}
// Use the exact fragment material captured from realism.mjs and the r164 fullscreen triangle.
// Only the final display target changes from the browser framebuffer to an RGBA8 texture.
const glReplay = async ({ width, height, fragment, exposure, lift }, linear) => {
  const THREE = await import("/assets/js/three.module.min.js");
  const { OutputPass } = await import("/assets/js/vendor/three-r164/postprocessing/OutputPass.js");
  const begin = performance.now();
  const renderer = new THREE.WebGLRenderer({ depth: false, stencil: false, antialias: false });
  const gl = renderer.getContext();
  const rendererName = gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
  const gotDevice = performance.now();
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;
  const finish = new OutputPass();
  finish.material.fragmentShader = fragment;
  finish.uniforms.coastalShadowLift = { value: lift };
  const target = new THREE.WebGLRenderTarget(width, height, { depthBuffer: false, stencilBuffer: false });
  const texture = new THREE.DataTexture(linear, width, height, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  const pixel = new Uint8Array(4);
  function batch(n) {
    for (let i = 0; i < n; i++) finish.render(renderer, target, { texture });
    renderer.readRenderTargetPixels(target, 0, 0, 1, 1, pixel);
    if (gl.getError() || gl.isContextLost()) throw new Error("WebGL draw failed");
  }
  batch(1);
  const first = performance.now();
  return {
    rendererName,
    deviceMs: gotDevice - begin,
    firstMs: first - begin,
    batch,
    read: () => {
      const result = new Uint8Array(width * height * 4);
      renderer.readRenderTargetPixels(target, 0, 0, width, height, result);
      if (gl.getError()) throw new Error("WebGL read failed");
      return result;
    },
    close() {
      texture.dispose();
      target.dispose();
      finish.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
};
// Both replays keep row zero of the original WebGL readback in row zero of their outputs.
// Turn the frames upright only for illustration. Compare the unmodified bytes.
const gpuReplay = async ({ width, height, exposure, lift }, linear, code) => {
  const begin = performance.now();
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: "high-performance" });
  if (!adapter || adapter.info.isFallbackAdapter) throw new Error("Hardware WebGPU unavailable");
  const device = await adapter.requestDevice();
  const gotDevice = performance.now();
  let failed;
  device.addEventListener("uncapturederror", (e) => {
    failed = e.error.message;
  });
  device.lost.then((info) => {
    if (info.reason !== "destroyed") failed = info.message || "Device lost";
  });
  const rendererName = adapter.info.vendor + " " + adapter.info.architecture;
  const size = [width, height];
  const input = device.createTexture({ size, format: "rgba16float", usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
  const output = device.createTexture({ size, format: "rgba8unorm", usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
  const module = device.createShaderModule({ code });
  const pipeline = await device.createRenderPipelineAsync({
    layout: "auto",
    vertex: { module, entryPoint: "cover" },
    fragment: { module, entryPoint: "pixel", targets: [{ format: "rgba8unorm" }] },
  });
  const uniform = device.createBuffer({ size: 8, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const bindings = device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: input.createView() },
      { binding: 1, resource: { buffer: uniform } },
    ],
  });
  const surface = output.createView();
  device.queue.writeTexture({ texture: input }, linear, { bytesPerRow: width * 8 }, size);
  device.queue.writeBuffer(uniform, 0, new Float32Array([exposure, lift]));
  const readBuffer = (size) => device.createBuffer({ size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  const checkpoint = readBuffer(4);
  async function batch(n) {
    for (let i = 0; i < n; i++) {
      const command = device.createCommandEncoder();
      const pass = command.beginRenderPass({ colorAttachments: [{ view: surface, loadOp: "clear", clearValue: [0, 0, 0, 1], storeOp: "store" }] });
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, bindings);
      pass.draw(3);
      pass.end();
      if (i === n - 1) command.copyTextureToBuffer({ texture: output }, { buffer: checkpoint }, [1, 1]);
      device.queue.submit([command.finish()]);
    }
    await checkpoint.mapAsync(GPUMapMode.READ);
    checkpoint.unmap();
    if (failed) throw new Error(failed);
  }
  await batch(1);
  const first = performance.now();
  return {
    rendererName,
    deviceMs: gotDevice - begin,
    firstMs: first - begin,
    batch,
    read: async () => {
      const download = readBuffer(width * height * 4);
      const command = device.createCommandEncoder();
      command.copyTextureToBuffer({ texture: output }, { buffer: download, bytesPerRow: width * 4 }, size);
      device.queue.submit([command.finish()]);
      await download.mapAsync(GPUMapMode.READ);
      const result = new Uint8Array(download.getMappedRange()).slice();
      download.unmap();
      download.destroy();
      if (failed) throw new Error(failed);
      return result;
    },
    close() {
      input.destroy();
      output.destroy();
      uniform.destroy();
      checkpoint.destroy();
      device.destroy();
    },
  };
};
async function trial(browser, width, key) {
  assert(/^(gl|gpu)\d+$/.test(key));
  const backend = key.startsWith("gl") ? "gl" : "gpu";
  const meta = JSON.parse(fs.readFileSync(filename(width, "meta.json")));
  const input = fs.readFileSync(filename(width, "half"));
  const reference = fs.readFileSync(filename(width, "byte"));
  assert.equal(meta.low, low);
  assert.equal(meta.width, width);
  assert(meta.byteHash === hash(reference) && meta.halfHash === hash(input));
  const wgsl = fs.readFileSync(path.join(__dirname, "display.wgsl"), "utf8");
  const errors = [],
    parts = [];
  const page = await browser.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.route(base + "/__trial/", (r) => r.fulfill({ contentType: "text/html", body: '<!doctype html><link rel="icon" href="data:,">' }));
  await page.route(base + "/__trial/frame/*", async (r) => {
    const offset = Number(r.request().url().split("/").pop());
    await r.fulfill({ body: input.subarray(offset, offset + 4194304), contentType: "application/octet-stream" });
  });
  await page.route(base + "/__trial/pixels", async (r) => {
    parts.push(r.request().postDataBuffer());
    await r.fulfill({ status: 204 });
  });
  await page.goto(base + "/__trial/");
  await page.addScriptTag({ content: "globalThis.createReplay=" + (backend === "gpu" ? gpuReplay : glReplay).toString() });
  const record = await page.evaluate(
    async ({ meta, wgsl }) => {
      const data = new Uint8Array(meta.width * meta.height * 8);
      for (let offset = 0; offset < data.byteLength; offset += 4194304) {
        const block = await fetch("frame/" + offset);
        data.set(new Uint8Array(await block.arrayBuffer()), offset);
      }
      const r = await globalThis.createReplay(meta, new Uint16Array(data.buffer), wgsl);
      try {
        const { firstMs, deviceMs, rendererName } = r;
        const samples = [];
        const count = 64;
        for (let i = 0; i < 13; i++) {
          // Both APIs return a single pixel after each group of 64 draws.
          const start = performance.now();
          await r.batch(count);
          if (i >= 2) samples.push((performance.now() - start) / count);
        }
        const bytes = await r.read();
        for (let i = 0; i < bytes.length; i += 4194304) {
          const sent = await fetch("pixels", { method: "POST", body: bytes.subarray(i, i + 4194304) });
          if (!sent.ok) throw new Error("Missing block");
        }
        return { firstMs, deviceMs, rendererName, count, samples };
      } finally {
        r.close();
      }
    },
    { meta, wgsl }
  );
  const pixels = Buffer.concat(parts);
  await page.close();
  assert.deepEqual(errors, []);
  assert(/nvidia/i.test(record.rendererName));
  if (backend === "gpu") assert(/ampere/i.test(record.rendererName));
  else assert(record.rendererName === meta.renderer);
  assert.equal(pixels.length, reference.length);
  fs.writeFileSync(filename(width, key), pixels);
  function compare(b) {
    let changed = 0,
      max = 0,
      over = 0,
      sum = 0,
      alpha = 0;
    for (let i = 0; i < b.length; i += 4) {
      const err = Math.max(...[0, 1, 2, 3].map((c) => Math.abs(b[i + c] - pixels[i + c])));
      if (err > 0) changed++;
      max = Math.max(err, max);
      if (err > 1) over++;
      sum += err;
      if (b[i + 3] !== pixels[i + 3]) alpha++;
    }
    return { max, over, changed, alpha, mean: sum / (b.length / 4) };
  }
  const original = compare(reference);
  const glFile = filename(width, "gl1");
  const webgl = key === "gl1" ? null : compare(fs.readFileSync(glFile));
  const median = [...record.samples].sort((a, b) => a - b)[5];
  const results = {
    key,
    width,
    version: browser.version(),
    ...record,
    median,
    original,
    webgl,
    hash: hash(pixels),
    source: meta.halfHash,
    shader: hash(wgsl),
  };
  fs.writeFileSync(filename(width, key + ".json"), JSON.stringify(results, null, 2));
  console.log(key, width, record.rendererName, "device", record.deviceMs, "first", record.firstMs, "median", median, original, webgl);
  assert.equal(original.over, 0);
  assert.equal(original.alpha, 0);
  if (backend === "gl") assert.equal(original.changed, 0);
  if (key.endsWith("2")) assert.equal(hash(pixels), hash(fs.readFileSync(filename(width, backend + "1"))));
  if (webgl) assert.equal(webgl.over, 0);
}
(async () => {
  const width = Number(process.argv[2]);
  assert([2560, 3840].includes(width));
  const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11"] });
  try {
    console.log(browser.version());
    if (!process.argv[3]) {
      assert(!fs.existsSync(filename(width, "meta.json")), "Use a new OUT directory for a new capture.");
      await capture(browser, width);
    } else await trial(browser, width, process.argv[3]);
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
