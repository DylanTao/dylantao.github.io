const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const out = path.resolve(__dirname, "../../../../.jekyll-cache/visual-qa/adaptive", process.argv[2]);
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
      const src = fs.readFileSync(
        path.resolve(process.env.SOURCE_ROOT || path.resolve(__dirname, "../../../.."), "assets/js/home-scene/controller.mjs"),
        "utf8"
      );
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
    await p.waitForFunction(
      () => {
        const e = document.querySelector("[data-home-desk-scene]");
        e.labScene.requestFrame();
        const a = e.getSceneEvidence();
        return a.fullscreen && a.currentRoom === "outside" && a.simulation.lightField?.ready && !a.traveling;
      },
      null,
      { timeout: 50000 }
    );
    await frame(4);
    console.log("ready", errors);
    const view = async (eye, target, fov) => {
      const [x, y, z] = eye.map((n, i) => n - target[i]),
        radius = Math.hypot(x, y, z);
      await host.evaluate((e, pose) => e.setLabCamera(pose), { target, yaw: Math.atan2(x, z), pitch: Math.asin(y / radius), radius, fov });
      await frame(5);
    };

    const methods = ["full", "tile"];
    const samples = {};
    for (const [name, args] of Object.entries({
      shore: [[7, -1, -22], [8, -5, -4], 45],
      bay: [[14, 5, -53], [14, -4, -2], 45],
      pencil: [[14, 5, -53], [14, -4, -2], 45],
    })) {
      if (name === "pencil") {
        await p.evaluate(() => window.siteArt.set("pencil", false));
        await p.waitForFunction(() => document.documentElement.dataset.artStyle === "pencil", null, { timeout: 15000 });
        await p.waitForTimeout(1500);
      }
      await view(...args);
      const set = await host.evaluate(async (e) => {
        const { renderer, camera, scene, THREE: T } = e.labScene;
        const gl = renderer.getContext();
        const debug = gl.getExtension("WEBGL_debug_renderer_info");
        const backend = debug && gl.getParameter(debug.UNMASKED_RENDERER_WEBGL);
        const candidates = [];
        scene.traverse((o) => {
          if (o.isMesh && o.geometry.index && /cliff_foundation/.test(o.name)) candidates.push(o);
        });
        if (!candidates.length) throw Error("No cliff");
        const banks = candidates.map((o) => {
          const g = o.geometry,
            idx = g.index,
            a = g.attributes.position,
            tiles = new Map();
          const v = new T.Vector3(),
            box = new T.Box3();
          for (let j = 0; j < idx.count; j += 3) {
            box.makeEmpty();
            for (let k = j; k < j + 3; k++) box.expandByPoint(v.fromBufferAttribute(a, idx.array[k]).applyMatrix4(o.matrixWorld));
            box.getCenter(v);
            const key = [Math.floor(v.x / 8), Math.floor(v.z / 8)].join();
            if (!tiles.has(key)) tiles.set(key, { box: new T.Box3(), ids: [] });
            const t = tiles.get(key);
            t.box.union(box);
            t.ids.push(idx.array[j], idx.array[j + 1], idx.array[j + 2]);
          }
          const scratch = new T.BufferAttribute(new idx.array.constructor(idx.count), 1).setUsage(T.DynamicDrawUsage);
          return { o, g, idx, tiles: Array.from(tiles.values()), scratch, range: { ...g.drawRange } };
        });
        const primary = renderer.render,
          frustum = new T.Frustum(),
          projection = new T.Matrix4();
        let enabled = false,
          passes = 0,
          skips = 0,
          triangles = 0;
        renderer.render = function (s, c) {
          if (!enabled || s !== scene || c !== camera) return primary.call(this, s, c);
          if (renderer.shadowMap.enabled && renderer.shadowMap.needsUpdate) {
            skips++;
            return primary.call(this, s, c);
          }
          passes++;
          frustum.setFromProjectionMatrix(projection.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
          for (const b of banks) {
            let end = 0,
              plan = "";
            for (const tile of b.tiles) {
              const use = frustum.intersectsBox(tile.box);
              plan += use ? 1 : 0;
              if (use) end += tile.ids.length;
            }
            if (plan !== b.last) {
              let pos = 0;
              for (const [i, tile] of b.tiles.entries())
                if (plan[i] === "1") {
                  b.scratch.array.set(tile.ids, pos);
                  pos += tile.ids.length;
                }
              b.last = plan;
              b.scratch.needsUpdate = true;
            }
            b.g.setIndex(b.scratch);
            b.g.setDrawRange(0, end);
            b.before = b.o.onBeforeShadow;
            b.after = b.o.onAfterShadow;
            b.o.onBeforeShadow = function (...args) {
              b.g.setIndex(b.idx);
              b.g.setDrawRange(b.range.start, b.range.count);
              return b.before.apply(this, args);
            };
            b.o.onAfterShadow = function (...args) {
              b.g.setIndex(b.scratch);
              b.g.setDrawRange(0, end);
              return b.after.apply(this, args);
            };
            triangles += end / 3;
          }
          try {
            return primary.call(this, s, c);
          } finally {
            for (const b of banks) {
              b.o.onBeforeShadow = b.before;
              b.o.onAfterShadow = b.after;
              b.g.setIndex(b.idx);
              b.g.setDrawRange(b.range.start, b.range.count);
            }
          }
        };
        const sample = new Uint8Array(4),
          rows = [],
          captures = {};
        let t;
        try {
          await new Promise((resolve, reject) => {
            const max = setTimeout(() => reject(Error("draw timeout")), 35000);
            window.trialStart = () => {
              enabled = rows.length % 4 === 1 || rows.length % 4 === 2;
              passes = skips = triangles = 0;
              t = performance.now();
            };
            window.trialEnd = () => {
              gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, sample);
              const mode = enabled ? "tile" : "full";
              const ms = Math.round((performance.now() - t) * 10) / 10;
              rows.push({ mode, ms, passes, skips, triangles, all: renderer.info.render.triangles, calls: renderer.info.render.calls });
              if (rows.length >= 29 && !captures[mode]) captures[mode] = renderer.domElement.toDataURL();
              if (rows.length >= 32) {
                clearTimeout(max);
                resolve();
              } else requestAnimationFrame(() => e.labScene.requestFrame());
            };
            e.labScene.requestFrame();
          });
        } finally {
          renderer.render = primary;
          delete window.trialStart;
          delete window.trialEnd;
        }
        return {
          backend,
          rows: rows.slice(8),
          captures,
          camera: camera.position.toArray(),
          sizes: banks.map((b) => b.idx.count / 3),
          shadow: { enabled: renderer.shadowMap.enabled, auto: renderer.shadowMap.autoUpdate },
        };
      });
      const png = require("pngjs").PNG,
        arr = [];
      for (const mode of methods) {
        const bytes = Buffer.from(set.captures[mode].split(",")[1], "base64");
        fs.writeFileSync(path.join(out, name + "-" + mode + ".png"), bytes);
        arr.push(png.sync.read(bytes));
      }
      delete set.captures;
      let total = 0,
        changed = 0,
        peak = 0;
      for (let i = 0; i < arr[0].data.length; i++) {
        const delta = Math.abs(arr[1].data[i] - arr[0].data[i]);
        if (delta) changed++;
        total += delta;
        peak = Math.max(peak, delta);
      }
      set.diff = { changed, peak, mean: total / arr[0].data.length };
      samples[name] = set;
      console.log(name, set.rows.slice(-2), set.diff, set.sizes, set.camera, set.shadow, errors);
      fs.writeFileSync(path.join(out, "site.json"), JSON.stringify(samples, null, 2));
    }
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
