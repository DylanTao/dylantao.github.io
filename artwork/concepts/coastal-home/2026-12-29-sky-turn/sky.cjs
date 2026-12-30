function recordAllocations() {
  const proto = WebGL2RenderingContext.prototype;
  const contexts = new WeakMap();
  const get = (gl) => {
    if (!contexts.has(gl)) contexts.set(gl, { objects: new Map(), bindings: new Map(), unit: gl.TEXTURE0, peak: 0, total: 0, unknown: {} });
    return contexts.get(gl);
  };
  function hook(key, handler) {
    const f = proto[key];
    proto[key] = function (...args) {
      const out = f.apply(this, args);
      handler(this, get(this), ...args);
      return out;
    };
  }
  const bind = (s, k, v) => s.bindings.set(k, v);
  const drop = (s, o) => {
    if (!o) return;
    const r = s.objects.get(o);
    if (r) {
      s.total -= r.bytes;
      s.objects.delete(o);
    }
  };
  function add(s, o, kind, bytes, format, width = 0, height = 0, depth = 0, levels = 1) {
    if (!o) return;
    drop(s, o);
    s.objects.set(o, { kind, format, width, height, depth, levels, bytes });
    s.total += bytes;
    s.peak = Math.max(s.total, s.peak);
  }
  hook("bindBuffer", (gl, s, target, obj) => bind(s, target, obj));
  hook("bufferData", (gl, s, target, src, usage, off, len) => {
    const bytes = typeof src === "number" ? src : len ? len * src.BYTES_PER_ELEMENT : src.byteLength - (off || 0) * (src.BYTES_PER_ELEMENT || 1);
    add(
      s,
      s.bindings.get(target),
      "buffer",
      bytes,
      target === gl.ARRAY_BUFFER ? "attributes" : target === gl.ELEMENT_ARRAY_BUFFER ? "indices" : String(target)
    );
  });
  hook("bindRenderbuffer", (gl, s, t, o) => bind(s, t, o));
  hook("activeTexture", (gl, s, u) => (s.unit = u));
  hook("bindTexture", (gl, s, t, o) => bind(s, t + ":" + s.unit, o));
  for (const method of ["deleteTexture", "deleteRenderbuffer", "deleteBuffer"]) hook(method, (gl, s, o) => drop(s, o));
  const formats = {
    R8: 1,
    R8UI: 1,
    ALPHA: 1,
    LUMINANCE: 1,
    RED: 1,
    RG8: 2,
    R16F: 2,
    R16UI: 2,
    DEPTH_COMPONENT16: 2,
    RGB565: 2,
    RGBA4: 2,
    RGB8: 3,
    RGB: 3,
    SRGB8: 3,
    DEPTH_COMPONENT24: 3,
    RGBA8: 4,
    RGBA: 4,
    SRGB8_ALPHA8: 4,
    RG16F: 4,
    R32F: 4,
    RGBA8UI: 4,
    DEPTH_COMPONENT32F: 4,
    DEPTH24_STENCIL8: 4,
    R11F_G11F_B10F: 4,
    RGB10_A2: 4,
    RGB16F: 6,
    RG32F: 8,
    RGBA16F: 8,
    DEPTH32F_STENCIL8: 8,
    RGB32F: 12,
    RGBA32F: 16,
    RGBA32UI: 16,
  };
  const table = new Map(Object.entries(formats).map(([k, n]) => [proto[k], { name: k, bpp: n }]));
  function store(gl, s, o, kind, fmt, w, h, d, count, mip3d = false) {
    const info = table.get(fmt);
    if (!info) {
      s.unknown[fmt] = (s.unknown[fmt] || 0) + 1;
      return;
    }
    let size = 0;
    for (let i = 0; i < count; i++) size += Math.max(1, w >> i) * Math.max(1, h >> i) * (mip3d ? Math.max(1, d >> i) : d) * info.bpp;
    add(s, o, kind, size, info.name, w, h, d, count);
  }
  hook("texStorage2D", (gl, s, t, n, f, w, h) =>
    store(gl, s, s.bindings.get(t + ":" + s.unit), "texture", f, w, h, t === gl.TEXTURE_CUBE_MAP ? 6 : 1, n)
  );
  hook("texStorage3D", (gl, s, t, n, f, w, h, d) => store(gl, s, s.bindings.get(t + ":" + s.unit), "texture", f, w, h, d, n, t === gl.TEXTURE_3D));
  hook("renderbufferStorage", (gl, s, t, f, w, h) => store(gl, s, s.bindings.get(t), "renderbuffer", f, w, h, 1, 1));
  hook("renderbufferStorageMultisample", (gl, s, t, n, f, w, h) => store(gl, s, s.bindings.get(t), "renderbuffer", f, w, h, Math.max(1, n), 1));
  hook("texImage2D", (gl, s, t, l, f, ...tail) => {
    if (l !== 0) return;
    const cube = t >= gl.TEXTURE_CUBE_MAP_POSITIVE_X && t <= gl.TEXTURE_CUBE_MAP_NEGATIVE_Z;
    const [w, h] = tail.length >= 6 ? tail : [tail[2]?.width, tail[2]?.height];
    if (w && h) store(gl, s, s.bindings.get((cube ? gl.TEXTURE_CUBE_MAP : t) + ":" + s.unit), "mutable base", f, w, h, cube ? 6 : 1, 1);
  });
  hook("texImage3D", (gl, s, t, l, f, w, h, d) => {
    if (l === 0) store(gl, s, s.bindings.get(t + ":" + s.unit), "mutable base", f, w, h, d, 1);
  });
  for (const key of ["compressedTexImage2D", "compressedTexImage3D"]) hook(key, (gl, s, t, l, f) => (s.unknown[f] = (s.unknown[f] || 0) + 1));
  window.allocSnapshot = (gl) => {
    const s = get(gl),
      items = [...s.objects.values()].sort((a, b) => b.bytes - a.bytes);
    const buckets = {};
    for (const v of items) {
      const b = (buckets[v.kind + " " + v.format] ??= { count: 0, bytes: 0 });
      b.count++;
      b.bytes += v.bytes;
    }
    return { objects: items.length, bytes: s.total, peak: s.peak, unknown: s.unknown, buckets, largest: items.slice(0, 12) };
  };
}
const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const out = path.resolve(process.cwd(), ".jekyll-cache/visual-qa/sky-turn", process.argv[2]);
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const p = await b.newPage({
      viewport: { width: 960, height: 600 },
      timezoneId: "America/Los_Angeles",
      reducedMotion: "reduce",
      deviceScaleFactor: 1,
    });
    await p.addInitScript(recordAllocations);
    const errors = [];
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 140));
    });
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await p.route(/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "application/javascript" }));
    await p.route("**/home-scene/controller.mjs*", async (r) => {
      const response = await r.fetch();
      const src = fs.readFileSync(path.resolve(process.env.SOURCE_ROOT || process.cwd(), "assets/js/home-scene/controller.mjs"), "utf8");
      const body = src
        .replace("renderer.info.reset();", "renderer.info.reset();window.trialStart?.();")
        .replace("entranceCull?.end();", "entranceCull?.end();window.trialEnd?.();")
        .replace(
          "container.labScene = { scene, sun, settings:",
          "container.labScene = { get renderer(){return renderer},get camera(){return camera},THREE,scene,sun,settings:"
        );
      if (body === src) throw Error("controller hook missing");
      console.log("instrumented", r.request().url());
      await r.fulfill({ response, body });
    });
    await p.route("**/home-scene/reflection.mjs*", async (r) => {
      const response = await r.fetch();
      const src = fs.readFileSync("assets/js/home-scene/reflection.mjs", "utf8");
      const body = src
        .replace("direction.y > 0 && water &&", "!window.forceMirror && direction.y > 0 && water &&")
        .replace(
          "uniforms.reflectionStrength.value = enabled",
          "window.mirrorState=()=>({captures,reuses,active:uniforms.reflectionStrength.value});uniforms.reflectionStrength.value = enabled"
        );
      assert.notEqual(body, src);
      await r.fulfill({ response, body });
    });
    await p.clock.setFixedTime(new Date("2026-12-25T16:15:00-08:00"));
    await p.goto("http://127.0.0.1:8080/?scene-lab=1&look=realistic&sound=0&quality=standard", { waitUntil: "domcontentloaded" });
    const host = p.locator("[data-home-desk-scene]");
    await p.locator('[data-home-desk-mode="3d"]').click();
    await host.scrollIntoViewIfNeeded();
    console.log("loading");
    const frame = async (count) => {
      const n = await host.evaluate((e) => e.getSceneEvidence().frames);
      await p.waitForFunction(
        (f) => {
          const el = document.querySelector("[data-home-desk-scene]");
          el.labScene.requestFrame();
          return el.getSceneEvidence().frames >= f;
        },
        n + count,
        { timeout: 40000 }
      );
    };
    await p.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 90000 });
    console.log("loaded");
    await p.locator("[data-world-fullscreen]").first().click();
    await p
      .locator('[data-world-room="outside"]')
      .first()
      .evaluate((el) => el.click());
    // The initial low-cost coast can already report "outside" while the
    // detailed scene is still arriving. Compare the same geometry each time.
    const required = JSON.parse(fs.readFileSync("assets/models/home/manifest.json", "utf8"))
      .streamedDetails.filter((d) => d.places.includes("outside") || d.firstFrame?.includes("outside"))
      .map((d) => d.file);
    await p.waitForFunction(
      (files) => {
        const e = document.querySelector("[data-home-desk-scene]");
        e.labScene.requestFrame();
        const a = e.getSceneEvidence();
        const { ready, pending } = a.loading.streamedDetails;
        return (
          a.fullscreen &&
          a.currentRoom === "outside" &&
          a.simulation.lightField?.ready &&
          !a.traveling &&
          pending.length === 0 &&
          files.every((name) => ready.includes(name))
        );
      },
      required,
      { timeout: 90000 }
    );
    await frame(4);
    console.log("ready", errors);

    const data = await host.evaluate(async (e) => {
      const { renderer, camera, scene, sun } = e.labScene,
        gl = renderer.getContext();
      const debug = gl.getExtension("WEBGL_debug_renderer_info");
      const result = { passes: {}, backend: debug && gl.getParameter(debug.UNMASKED_RENDERER_WEBGL), start: window.allocSnapshot(gl), frames: [] };
      const original = renderer.renderBufferDirect;
      const targets = new Map();
      let row,
        meshes = new Map(),
        t;
      const add = (d, c, tr) => {
        d.calls += c;
        d.triangles += tr;
      };
      renderer.renderBufferDirect = function (c, s, g, m, o, group) {
        if (!row) return original.apply(this, arguments);
        const rt = renderer.getRenderTarget();
        if (rt && !targets.has(rt)) targets.set(rt, targets.size + 1);
        const stage = m.isMeshDepthMaterial ? "depth" : c === camera ? "primary" : s === scene ? "other camera" : "auxiliary";
        const key = stage + " · " + (rt ? "target " + targets.get(rt) + " " + rt.width + "×" + rt.height : "canvas");
        if (!result.passes[key])
          result.passes[key] = {
            texture: rt?.texture?.name || "",
            material: m.type,
            sunCamera: c === sun.shadow?.camera,
            renderer: s === scene ? "world" : "auxiliary",
          };
        const calls = renderer.info.render.calls,
          tri = renderer.info.render.triangles;
        const answer = original.apply(this, arguments);
        const dc = renderer.info.render.calls - calls,
          dt = renderer.info.render.triangles - tri;
        const pass = (row.passes[key] ??= { calls: 0, triangles: 0 });
        add(pass, dc, dt);
        if (!meshes.has(o)) meshes.set(o, { name: o.name || o.parent?.name || o.type, stages: {}, calls: 0, triangles: 0 });
        add(meshes.get(o), dc, dt);
        add((meshes.get(o).stages[key] ??= { calls: 0, triangles: 0 }), dc, dt);
        return answer;
      };
      const pixel = new Uint8Array(4);
      // Control, candidate and repeat control. Include the first return to the water.
      const pitch = [-0.2, 0.28, 0.39, 0.45, 0.63, 0.86, 1.0, 1.09, 0.92, 0.78, 0.48, 0.4, 0.25, -0.1, -0.28];
      const pose = (i) => {
        const phase = i % pitch.length;
        const y = pitch[phase],
          radius = 18;
        window.forceMirror = i < pitch.length || i >= 2 * pitch.length;
        const yaw = 3.08 + phase * 0.01,
          eye = [9, -1, -28],
          offset = [Math.sin(yaw) * Math.cos(y), -Math.sin(y), Math.cos(yaw) * Math.cos(y)];
        e.setLabCamera({ target: eye.map((a, d) => a - radius * offset[d]), radius, fov: 45, yaw, pitch: -y });
      };
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(Error("Camera sweep stalled")), 60000);
        let i = 0;
        window.trialStart = () => {
          t = performance.now();
          row = { position: camera.position.toArray(), passes: {} };
        };
        window.trialEnd = () => {
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
          row.drawMs = Math.round((performance.now() - t) * 10) / 10;
          row.calls = renderer.info.render.calls;
          row.triangles = renderer.info.render.triangles;
          row.remainingCalls = row.calls - Object.values(row.passes).reduce((s, r) => s + r.calls, 0);
          row.remainingTriangles = row.triangles - Object.values(row.passes).reduce((s, r) => s + r.triangles, 0);
          row.mirror = window.mirrorState();
          row.control = window.forceMirror;
          row.pitch = pitch[i % pitch.length];
          if ([0, 2, 4, 6, 7, 10, 11, 12, 14].includes(i % pitch.length)) {
            row.memory = window.allocSnapshot(gl);
            row.three = { ...renderer.info.memory };
            row.frame = renderer.domElement.toDataURL();
          }
          result.frames.push(row);
          row = null;
          if (++i === 3 * pitch.length) {
            clearTimeout(timeout);
            resolve();
          } else pose(i);
        };
        pose(0);
      });
      delete window.trialStart;
      delete window.trialEnd;
      renderer.renderBufferDirect = original;
      result.largestObjects = [...meshes.values()]
        .sort((a, b) => b.triangles - a.triangles)
        .slice(0, 12)
        .map(({ geometry, ...r }) => r);
      result.byCalls = [...meshes.values()]
        .sort((a, b) => b.calls - a.calls)
        .slice(0, 8)
        .map(({ geometry, ...r }) => r);
      return result;
    });
    assert.equal(data.frames.length, 45);
    assert.ok(data.frames.every((f) => f.remainingTriangles === 0 && f.remainingCalls === 0));
    for (const [i, row] of data.frames.entries())
      if (row.frame) {
        fs.writeFileSync(path.join(out, i + ".png"), Buffer.from(row.frame.split(",")[1], "base64"));
        delete row.frame;
      }
    fs.writeFileSync(path.join(out, "motion.json"), JSON.stringify(data, null, 2));
    for (const [i, row] of data.frames.entries()) console.log(i, row.pitch, row.mirror.active, row.mirror.captures, row.triangles);
    assert(data.frames.slice(0, 15).every((row) => row.mirror.active));
    assert(data.frames.slice(18, 27).every((row) => !row.mirror.active && row.mirror.captures === data.frames[17].mirror.captures));
    assert(data.frames[17].mirror.active && data.frames[29].mirror.active);
    assert(data.frames[27].mirror.active && data.frames[27].mirror.captures === data.frames[26].mirror.captures + 1);
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
