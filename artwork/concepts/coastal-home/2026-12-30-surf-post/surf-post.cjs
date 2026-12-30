// Run at repository root with the Docker preview up. The comparison stays in Playwright.
const { chromium } = require(require.resolve("playwright", { paths: [process.cwd()] }));
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const base = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080";
assert(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
const out = path.resolve(process.argv[2] || "");
assert(process.argv[2] && path.isAbsolute(process.argv[2]), "Give an absolute external output directory.");
const repo = process.cwd(),
  width = process.argv.includes("--1440p") ? 2560 : 3840,
  height = (width * 9) / 16;
assert(!out.toLowerCase().startsWith(repo.toLowerCase()) && fs.existsSync("assets/js/home-scene/realism.mjs"));
const replayOnly = process.argv.includes("--replay");
const analysisOnly = process.argv.includes("--check");
const archive = path.join(repo, "artwork/concepts/coastal-home");
const display = fs.readFileSync(path.join(archive, "2026-12-28-pacific-display/display.wgsl"), "utf8");
const bloomCode = fs.readFileSync(path.join(archive, "2026-12-28-pacific-bloom/bloom.wgsl"), "utf8");
const file = (tag) => path.join(out, tag);
const data = (tag) => fs.readFileSync(file(tag));
const save = (tag, value) => fs.writeFileSync(file(tag), value, { flag: "wx" });
const json = (value) => JSON.stringify(value, null, 2) + "\n";
const hash = (b) => createHash("sha256").update(b).digest("hex");
const route = "/__surf_post/";
const frames = [0, 1, 2, 2];
const errors = [];
const listen = (page) => {
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
};
// Capture native scene output immediately after the original draws. No shader changes.
const captureOutput = (output, contact, THREE, bloom, beauty, haze, temporal) => {
  const render = bloom.render.bind(bloom);
  const grab = (renderer, target) => {
    const raw = new Uint16Array(target.width * target.height * 4);
    renderer.readRenderTargetPixels(target, 0, 0, target.width, target.height, raw);
    return raw;
  };
  bloom.render = (renderer, write, read, ...rest) => {
    const yes = window.keepOutput;
    const raw = yes ? grab(renderer, read) : null;
    render(renderer, write, read, ...rest);
    if (yes) {
      const high = grab(renderer, bloom.renderTargetBright);
      let bright = 0;
      for (let i = 0; i < high.length; i += 4) if ((high[i] | high[i + 1] | high[i + 2]) & 32767) bright++;

      const recipe = {
        threshold: bloom.threshold,
        strength: bloom.strength,
        radius: bloom.radius,
        width: bloom.highPassUniforms.smoothWidth.value,
        levels: bloom.renderTargetsVertical.map((t, i) => [t.width, t.height, bloom.separableBlurMaterials[i].uniforms.gaussianCoefficients.value]),
        tints: bloom.bloomTintColors.map((v) => v.toArray()),
      };
      window.hdr = { raw, half: grab(renderer, read) };
      window.recipe = recipe;
      window.bright = bright;
    }
  };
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
      window.pixels = { byte, ...window.hdr };
      window.saved = {
        bright: window.bright,
        view: beauty.camera.matrixWorldInverse.toArray(),
        projection: beauty.camera.projectionMatrix.toArray(),
        shadow: beauty.scene.children
          .filter((v) => v.isDirectionalLight && v.castShadow)
          .map((v) => [v.shadow.camera.right, ...v.shadow.matrix.elements]),
        haze: !!haze?.pass.enabled,
        temporal: !!temporal?.pass.enabled,
        recipe: window.recipe,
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
async function capture(browser, width) {
  const height = (width * 9) / 16;
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: "reduce" });
  listen(page);
  await page.clock.setFixedTime(new Date("2026-06-21T15:00:00-07:00"));
  await page.addInitScript(() => localStorage.setItem("coastal-home-visited", "1"));
  await page.route(/\/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
  const source = fs.readFileSync("assets/js/home-scene/realism.mjs", "utf8");
  const pin = "if (bloom) composer.addPass(bloom);";
  assert.equal(source.split(pin).length, 2);
  await page.route(/\/assets\/js\/home-scene\/realism\.mjs/, (r) =>
    r.fulfill({
      body: source.replace(pin, () => pin + "\n(" + captureOutput.toString() + ")(output, contact, THREE, bloom, beauty, haze, temporal);"),
      contentType: "text/javascript",
    })
  );
  let pieces;
  await page.route(base + "/__surf_post/**", async (r) => {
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
  // Camera movement must not be confused with the first reveal of the
  // distant hills or the planting over the roof.
  await page.waitForFunction(
    () => {
      const world = document.querySelector("[data-home-desk-scene]").labScene.scene;
      return ["coastal-hinterland", "clifftop-flora"].every((name) => world.getObjectByName(name)?.visible);
    },
    null,
    { timeout: 90000 }
  );

  const result = [];
  for (const [i, k] of frames.entries()) {
    const eye = [-11.8569 + 0.2 * k, 17.15754, -44.6136],
      target = [3, -0.2, -2.4],
      seconds = 3 + k / 10;
    const [x, y, z] = eye.map((v, j) => v - target[j]);
    const pose = { target, yaw: Math.atan2(x, z), pitch: Math.atan2(y, Math.hypot(x, z)), radius: Math.hypot(x, y, z), fov: 38, free: true };
    // Advance the Pacific simulation and manual camera. Repeat the last pose unchanged.
    if (i < 3) {
      await scene.evaluate(
        (e, { seconds, pose }) => {
          if (!e.labScene.captureSurfTime(seconds)) throw Error("Surf time rejected");
          e.setLabCamera(pose);
        },
        { seconds, pose }
      );
      // The camera refits the coast shadow after 600 ms of rest. A 350 ms
      // wait compared a moving fit with a settled one at the repeat pose.
      await page.waitForTimeout(i ? 1700 : 3600);
    }
    pieces = { byte: [], raw: [], half: [] };
    await scene.evaluate(
      (e, { v, i }) => {
        if (i === 3) {
          if (!window.nextDraw) throw Error("Missing second draw");
          Object.assign(window, window.nextDraw);
          window.nextDraw = null;
          return;
        }
        window.saved = null;
        window.keepOutput = true;
        // The shortest turn sometimes ends a full revolution from the requested
        // yaw. Repeat the controller's settled angle, down to the last bit.
        e.setLabCamera({ ...v, yaw: e.getSceneEvidence().cameraOrbit.yaw });
      },
      { v: pose, i }
    );
    await page.waitForFunction(() => window.saved, null, { timeout: 30000 });
    // Capture again before moving any large buffers across the process
    // boundary. The full controller must run for both draws, including
    // the one-use palm crown coverage pass at 4K.
    if (i === 2) {
      await scene.evaluate((e) => {
        window.firstDraw = { pixels: window.pixels, saved: window.saved };
        window.saved = null;
        window.keepOutput = true;
        e.labScene.requestFrame();
      });
      await page.waitForFunction(() => window.saved, null, { timeout: 30000 });
      await page.evaluate(() => {
        window.nextDraw = { pixels: window.pixels, saved: window.saved };
        Object.assign(window, window.firstDraw);
        window.firstDraw = null;
      });
    }
    const meta = await scene.evaluate((e) => {
      const a = e.getSceneEvidence(),
        water = e.labScene.surfEvidence(0, -20);
      return {
        ...window.saved,
        coastReady: ["coastal-hinterland", "clifftop-flora"].every((name) => e.labScene.scene.getObjectByName(name)?.visible),
        camera: a.camera,
        fov: a.cameraFov,
        triangles: a.triangles,
        avatar: a.avatarId,
        room: a.currentRoom,
        mirror: a.ecology.water.reflection,
        waterSeconds: water?.seconds,
        waterUploads: water?.uploads,
      };
    });
    console.log("native", i, meta.camera, meta.waterSeconds, meta.bright, meta.samples, meta.error || "", errors);
    assert(meta.coastReady && !meta.error && meta.samples === 0 && meta.haze && meta.width === width && meta.height === height && meta.linear);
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
    assert(meta.camera.every((v, j) => Math.abs(v - eye[j]) < 0.0001) && meta.fov === 38);
    assert(meta.recipe.tints.flat().every((v) => v === 1));
    meta.seconds = seconds;
    // surfEvidence reports the last uploaded atlas (24 Hz), not simulation time.
    assert(meta.waterSeconds <= seconds + 1e-6 && meta.waterSeconds > seconds - 1 / 24 - 1 / 84 - 1e-6);
    if (i > 0 && i < 3) assert(meta.waterSeconds > result[i - 1].waterSeconds);
    await page.evaluate(async () => {
      for (const [k, v] of Object.entries(window.pixels)) {
        const raw = new Uint8Array(v.buffer);
        for (let i = 0; i < raw.length; i += 4194304) {
          const sent = await fetch("/__surf_post/" + k, { method: "POST", body: raw.subarray(i, i + 4194304) });
          if (!sent.ok) throw new Error(k);
        }
      }
    });
    assert.deepEqual(errors, []);
    for (const [id, a] of Object.entries(pieces)) {
      const data = Buffer.concat(a);
      assert.equal(data.length, width * height * (id === "byte" ? 4 : id === "raw" || id === "half" ? 8 : 2));
      meta[id + "Hash"] = hash(data);
      save(i + "-" + id, data);
    }

    result.push(meta);
    save(i + "-meta.json", json(meta));
    await page.evaluate(() => {
      window.pixels = window.hdr = window.saved = null;
    });
  }
  await page.close();
  save("frames.json", json({ sourceHash: hash(source.replaceAll("\r\n", "\n")), browser: browser.version(), result }));
}
// Use the exact fragment material captured from realism.mjs and the r164 fullscreen triangle.
// Only the final display target changes from the browser framebuffer to an RGBA8 texture.
const glReplay = async ({ width, height, fragment, exposure, lift, recipe }, linear) => {
  const THREE = await import("/assets/js/three.module.min.js");
  const { OutputPass } = await import("/assets/js/vendor/three-r164/postprocessing/OutputPass.js");
  const { UnrealBloomPass } = await import("/assets/js/vendor/three-r164/postprocessing/UnrealBloomPass.js");
  const { FullScreenQuad } = await import("/assets/js/vendor/three-r164/postprocessing/Pass.js");

  const renderer = new THREE.WebGLRenderer({ depth: false, stencil: false, antialias: false });
  const gl = renderer.getContext();
  const rendererName = gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);

  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;
  const finish = new OutputPass();
  finish.material.fragmentShader = fragment;
  finish.uniforms.coastalShadowLift = { value: lift };
  const target = new THREE.WebGLRenderTarget(width, height, { depthBuffer: false, stencilBuffer: false });
  const texture = new THREE.DataTexture(linear, width, height, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  const bloom = new UnrealBloomPass(new THREE.Vector2(width, height), recipe.strength, recipe.radius, recipe.threshold);
  const source = new THREE.WebGLRenderTarget(width, height, { depthBuffer: false, type: THREE.HalfFloatType });
  const copy = new FullScreenQuad(
    new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: { frame: { value: texture } },
      vertexShader: "void main(){gl_Position=vec4(position,1.);}",
      fragmentShader: "uniform sampler2D frame;void main(){gl_FragColor=texelFetch(frame, ivec2(gl_FragCoord.xy), 0);}",
    })
  );
  const pixel = new Uint8Array(4);
  function batch(n, skip) {
    for (let i = 0; i < n; i++) {
      renderer.setRenderTarget(source);
      copy.render(renderer);
      if (!skip) bloom.render(renderer, null, source);
      finish.render(renderer, target, source);
    }
    renderer.readRenderTargetPixels(target, 0, 0, 1, 1, pixel);
    if (gl.getError() || gl.isContextLost()) throw new Error("WebGL draw failed");
  }
  return {
    rendererName,
    update(next, skip = false) {
      texture.image.data = next;
      texture.needsUpdate = true;
      batch(1, skip);
    },
    read: () => {
      const result = new Uint8Array(width * height * 4);
      renderer.readRenderTargetPixels(target, 0, 0, width, height, result);
      if (gl.getError()) throw new Error("WebGL read failed");
      return result;
    },
    close() {
      copy.material.dispose();
      copy.dispose();
      source.dispose();
      bloom.dispose();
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
const gpuReplay = async ({ width, height, exposure, lift, recipe, bloomCode }, linear, code) => {
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: "high-performance" });
  if (!adapter || adapter.info.isFallbackAdapter) throw new Error("Hardware WebGPU unavailable");
  const device = await adapter.requestDevice();

  let failed;
  device.addEventListener("uncapturederror", (e) => {
    failed = e.error.message;
  });
  device.lost.then((info) => {
    if (info.reason !== "destroyed") failed = info.message || "Device lost";
  });
  const rendererName = adapter.info.vendor + " " + adapter.info.architecture;
  const size = [width, height];

  const tex = (w, h) =>
    device.createTexture({
      size: [w, h],
      format: "rgba16float",
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.COPY_SRC | GPUTextureUsage.RENDER_ATTACHMENT,
    });
  const raw = tex(width, height),
    input = tex(width, height);
  const filter = device.createSampler({ minFilter: "linear", magFilter: "linear" });
  const shader = device.createShaderModule({ code: bloomCode });
  const passes = [];
  const { levels, threshold, width: delta, radius, strength } = recipe;
  const equation = { operation: "add", srcFactor: "src-alpha", dstFactor: "one" };
  const cache = new Map();
  function setup(stage, source, dst, axis = [0, 0], weights = []) {
    const key = stage + weights.length;
    if (!cache.has(key)) {
      const target = { format: "rgba16float" };
      if (stage === "add") target.blend = { color: equation, alpha: equation };
      const fragment = { module: shader, entryPoint: stage, targets: [target] };
      if (stage === "blur") fragment.constants = { taps: weights.length };
      cache.set(key, device.createRenderPipelineAsync({ layout: "auto", vertex: { module: shader, entryPoint: "cover" }, fragment }));
    }
    const values = new Float32Array(20);
    values.set([1 / dst.width, 1 / dst.height, ...axis, threshold, delta, radius, strength, ...weights]);
    const params = device.createBuffer({ size: 80, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(params, 0, values);
    const resources = [filter, { buffer: params }, ...source.map((s) => s.createView())];
    const colorAttachments = [{ view: dst.createView(), loadOp: stage === "add" ? "load" : "clear", storeOp: "store", clearValue: [0, 0, 0, 0] }];
    passes.push(
      cache.get(key).then((pipeline) => {
        const group = device.createBindGroup({
          layout: pipeline.getBindGroupLayout(0),
          entries: resources.map((resource, binding) => ({ binding, resource })),
        });
        return (encoder) => {
          const pass = encoder.beginRenderPass({ colorAttachments });
          pass.setPipeline(pipeline);
          pass.setBindGroup(0, group);
          pass.draw(3);
          pass.end();
        };
      })
    );
  }
  const bright = tex(...levels[0]),
    vertical = [];
  setup("bright", [raw], bright);
  let last = bright,
    combined;
  for (const [w, h, weights] of levels) {
    const a = tex(w, h),
      b = tex(w, h);
    combined ??= a;
    setup("blur", [last], a, [1, 0], weights);
    setup("blur", [a], b, [0, 1], weights);
    vertical.push(b);
    last = b;
  }
  setup("combine", vertical, combined);
  setup("add", [combined], input);
  const calls = await Promise.all(passes);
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

  device.queue.writeBuffer(uniform, 0, new Float32Array([exposure, lift]));
  const readBuffer = (size) => device.createBuffer({ size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  const checkpoint = readBuffer(4);
  async function batch(n, skip) {
    for (let i = 0; i < n; i++) {
      const command = device.createCommandEncoder();
      command.copyTextureToTexture({ texture: raw }, { texture: input }, size);
      if (!skip) for (const draw of calls) draw(command);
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
  return {
    rendererName,
    async update(next, skip = false) {
      device.queue.writeTexture({ texture: raw }, next, { bytesPerRow: width * 8 }, size);
      await batch(1, skip);
    },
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
async function replay(browser, key, meta) {
  const page = await browser.newPage();
  listen(page);
  const parts = [];
  let raw;
  await page.route(base + route, (r) => r.fulfill({ contentType: "text/html", body: '<!doctype html><link rel="icon" href="data:,">' }));
  await page.route(base + route + "frame/*", (r) => {
    const offset = Number(r.request().url().split("/").pop());
    return r.fulfill({ body: raw.subarray(offset, offset + 4194304), contentType: "application/octet-stream" });
  });
  await page.route(base + route + "pixels", (r) => {
    parts.push(r.request().postDataBuffer());
    return r.fulfill({ status: 204 });
  });
  await page.goto(base + route);
  await page.addScriptTag({ content: "globalThis.createReplay=" + (key === "gpu" ? gpuReplay : glReplay).toString() });
  const renderer = await page.evaluate(
    async ({ meta, display }) => {
      window.runner = await globalThis.createReplay(meta, new Uint16Array(meta.width * meta.height * 4), display);
      return window.runner.rendererName;
    },
    { meta: { ...meta, bloomCode }, display }
  );
  assert(/nvidia/i.test(renderer));
  if (key === "gl") assert.equal(renderer, meta.renderer);
  else assert(/ampere/i.test(renderer));
  for (const i of frames.keys()) {
    raw = data(i + "-raw");
    for (const skip of i === 0 ? [false, true] : [false]) {
      parts.length = 0;
      await page.evaluate(
        async ({ n, skip }) => {
          const input = new Uint8Array(n);
          for (let offset = 0; offset < n; offset += 4194304) {
            const block = await fetch("frame/" + offset);
            input.set(new Uint8Array(await block.arrayBuffer()), offset);
          }
          await window.runner.update(new Uint16Array(input.buffer), skip);
          const bytes = await window.runner.read();
          for (let i = 0; i < bytes.length; i += 4194304) {
            const sent = await fetch("pixels", { method: "POST", body: bytes.subarray(i, i + 4194304) });
            if (!sent.ok) throw Error("Missing block");
          }
        },
        { n: raw.length, skip }
      );
      const pixels = Buffer.concat(parts);
      assert.equal(pixels.length, width * height * 4);
      save(i + "-" + key + (skip ? "-skip" : ""), pixels);
      console.log(key, i, skip ? "no bloom" : "full", hash(pixels).slice(0, 16));
    }
  }
  await page.evaluate(() => window.runner.close());
  await page.close();
  assert.deepEqual(errors, []);
  return renderer;
}

// All channels, all pixels. Optional predecessors yield signed inter-frame error.
function compare(a, b, priorA, priorB) {
  assert.equal(a.length, b.length);
  let peak = 0,
    changed = 0,
    over = 0,
    alpha = 0;
  for (let i = 0; i < a.length; i += 4) {
    let e = 0;
    for (let j = i; j < i + 4; j++) {
      const v = Math.abs(a[j] - b[j] - (priorA ? priorA[j] - priorB[j] : 0));
      if (j === i + 3 && v) alpha++;
      if (v > e) e = v;
    }
    if (e > peak) peak = e;
    if (e) changed++;
    if (e > 1) over++;
  }
  return { peak, changed, over, alpha };
}

function score(metadata, renderers) {
  const report = {
    browser: metadata.browser,
    renderers,
    width,
    height,
    source: metadata.sourceHash,
    shader: hash(display + bloomCode),
    frames: [],
    failures: [],
  };
  const requireTest = (ok, name) => {
    if (!ok) report.failures.push(name);
  };
  let previous;
  for (const i of frames.keys()) {
    const m = metadata.result[i];
    const current = Object.fromEntries(["byte", "gl", "gpu"].map((tag) => [tag, data(i + "-" + tag)]));
    const { byte, gl, gpu } = current;
    assert.equal(hash(byte), m.byteHash);
    assert.equal(hash(data(i + "-raw")), m.rawHash);
    assert.equal(hash(data(i + "-half")), m.halfHash);
    assert.equal(m.coastReady, true);
    assert.equal(byte.length, width * height * 4);
    const hashes = Object.fromEntries(Object.entries(current).map(([key, val]) => [key, hash(val)]));
    const stat = {
      i,
      seconds: m.seconds,
      camera: m.camera,
      waterSeconds: m.waterSeconds,
      bright: m.bright,
      coastReady: m.coastReady,
      triangles: m.triangles,
      temporal: m.temporal,
      hashes,
      raw: m.rawHash,
      half: m.halfHash,
      shadow: m.shadow,
      gl: compare(gl, byte),
      gpu: compare(gpu, byte),
      versusGL: compare(gpu, gl),
    };
    requireTest(!stat.gl.changed, i + " original WebGL exact");
    requireTest(!stat.gpu.over && !stat.gpu.alpha && !stat.versusGL.over, i + " WGSL within one byte, same alpha");
    if (!previous) {
      stat.noBloomGL = compare(data("0-gl-skip"), byte);
      stat.noBloomGPU = compare(data("0-gpu-skip"), byte);
      requireTest(m.bright > 0 && stat.noBloomGL.over && stat.noBloomGPU.over, "bloom negative");
    } else if (i === 3) {
      stat.nativeRepeat = compare(byte, previous.byte);
      stat.glRepeat = compare(gl, previous.gl);
      stat.gpuRepeat = compare(gpu, previous.gpu);
      requireTest(
        m.rawHash === metadata.result[2].rawHash &&
          m.halfHash === metadata.result[2].halfHash &&
          !stat.nativeRepeat.changed &&
          !stat.glRepeat.changed &&
          !stat.gpuRepeat.changed,
        "repeat unchanged"
      );
    } else {
      stat.stale = compare(previous.gpu, byte);
      stat.delta = compare(gpu, byte, previous.gpu, previous.byte);
      requireTest(m.rawHash !== metadata.result[i - 1].rawHash && stat.stale.over > 0, i + " stale input fails");
      requireTest(stat.delta.peak <= 2 && !stat.delta.alpha, i + " temporal bound from two one-byte limits");
    }
    console.log("frame", i, stat.gl, stat.gpu, stat.delta || stat.noBloomGPU || stat.gpuRepeat);
    report.frames.push(stat);
    previous = current;
  }
  if (analysisOnly) assert.deepEqual(report, JSON.parse(data("score.json")));
  else save("score.json", json(report));
  assert.deepEqual(report.failures, []);
}

(async () => {
  if (analysisOnly) return score(JSON.parse(data("frames.json")), JSON.parse(data("score.json")).renderers);
  if (!replayOnly) fs.mkdirSync(out);
  const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11"] });
  try {
    if (!replayOnly) await capture(browser, width);
    const meta = JSON.parse(data("frames.json"));
    assert.equal(meta.result.length, 4);
    assert.equal(meta.browser, browser.version());
    for (const [i, m] of meta.result.entries()) {
      assert.equal(hash(data(i + "-raw")), m.rawHash);
      assert.equal(hash(data(i + "-byte")), m.byteHash);
      assert.equal(hash(data(i + "-half")), m.halfHash);
      for (const key of ["recipe", "fragment", "lift", "exposure", "defines", "projection"]) assert.deepEqual(m[key], meta.result[0][key]);
      if (i === 3) {
        assert.deepEqual(m.view, meta.result[2].view);
        assert.deepEqual(m.shadow, meta.result[2].shadow);
      } else if (i) assert.notDeepEqual(m.view, meta.result[i - 1].view);
    }
    const renderers = {};
    for (const key of ["gl", "gpu"]) renderers[key] = await replay(browser, key, meta.result[0]);
    score(meta, renderers);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
