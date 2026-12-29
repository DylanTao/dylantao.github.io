const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const out = path.resolve(__dirname, "../../../../.jekyll-cache/visual-qa/shore-cost", process.argv[2]);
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
          "container.labScene = { get actor(){return actor},get renderer(){return renderer},get camera(){return camera},THREE,scene,sun,settings:"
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

    const report = {};
    const target = await host.evaluate((e) => {
      const { THREE: T, actor } = e.labScene;
      const center = new T.Box3().setFromObject(actor).getCenter(new T.Vector3()).toArray();
      if (!center.every(Number.isFinite)) throw Error("actor bounds unavailable");
      return center;
    });
    console.log("actor center", target);
    for (const [name, eye, focus, fov] of [
      ["bay", [14, 5, -53], [14, -4, -2], 45],
      ["water", [target[0], 0.55, -26], [target[0], -3, target[2]], 49],
      ["window", [7.6, 1.1, -13], [7.8, 0.4, 0.5], 49],
      ["terrace", [0.2, 0.9, -11], [1, 0.85, 3], 48],
      ["check", [14, 5, -53], [14, -4, -2], 45],
    ]) {
      const [x, y, z] = eye.map((v, i) => v - focus[i]),
        radius = Math.hypot(x, y, z);
      await host.evaluate((e, pose) => e.setLabCamera(pose), { target: focus, radius, fov, yaw: Math.atan2(x, z), pitch: Math.asin(y / radius) });
      await frame(9);
      const data = await host.evaluate(async (e, check) => {
        const { actor, renderer, camera, THREE: T, sun } = e.labScene;
        const gl = renderer.getContext();
        const debug = gl.getExtension("WEBGL_debug_renderer_info");
        const backend = debug && gl.getParameter(debug.UNMASKED_RENDERER_WEBGL);
        const draw = renderer.renderBufferDirect,
          render = renderer.render;
        const objects = new Set();
        if (check)
          e.labScene.scene.traverse((o) => {
            if (o.isMesh && o.name.includes("core_carved_mainland")) objects.add(o);
          });
        else actor.traverse((o) => objects.add(o));
        const rows = [],
          frames = {},
          sources = {},
          sample = new Uint8Array(4);
        const match = (c) => Number.isFinite(c.userData.seaClipHeight);
        let row, start, rt;
        const meter = () => ({ calls: 0, tris: 0, actorCalls: 0, actorTris: 0 });
        renderer.renderBufferDirect = function (c, s, g, m, o, group) {
          if (!row) return draw.apply(this, arguments);
          const mirror = match(c),
            belongs = objects.has(o);
          if (row.omit && mirror && belongs) {
            row.skips++;
            return;
          }
          const bucket = mirror ? row.mirror : c === camera ? row.primary : c === sun.shadow.camera ? row.sun : row.other;
          const before = renderer.info.render.calls,
            tri = renderer.info.render.triangles;
          const out = draw.apply(this, arguments);
          const d = renderer.info.render.calls - before,
            dt = renderer.info.render.triangles - tri;
          bucket.calls += d;
          bucket.tris += dt;
          if (belongs) {
            bucket.actorCalls += d;
            bucket.actorTris += dt;
          }
          return out;
        };
        renderer.render = function (s, c) {
          if (row && match(c)) rt = renderer.getRenderTarget();
          return render.apply(this, arguments);
        };
        try {
          await new Promise((resolve, reject) => {
            const timeout = setTimeout(() => reject(Error("draw stalled")), 45000);
            window.trialStart = () => {
              start = performance.now();
              rt = null;
              row = { omit: [1, 2].includes(rows.length % 4), primary: meter(), sun: meter(), mirror: meter(), other: meter(), skips: 0 };
            };
            window.trialEnd = () => {
              gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, sample);
              row.ms = Math.round(10 * (performance.now() - start)) / 10;
              row.calls = renderer.info.render.calls;
              row.tris = renderer.info.render.triangles;
              if (rows.length >= 28 && rt) {
                const key = row.omit ? "omit" : "source";
                const arr = new Uint16Array(rt.width * rt.height * 4);
                renderer.readRenderTargetPixels(rt, 0, 0, rt.width, rt.height, arr);
                sources[key] = arr;
                frames[key] = renderer.domElement.toDataURL();
              }
              rows.push(row);
              row = null;
              if (rows.length >= 30) {
                clearTimeout(timeout);
                resolve();
              } else requestAnimationFrame(() => e.labScene.requestFrame());
            };
            e.labScene.requestFrame();
          });
        } finally {
          renderer.renderBufferDirect = draw;
          renderer.render = render;
          delete window.trialStart;
          delete window.trialEnd;
        }
        let changed = 0,
          peak = 0,
          nz = 0;
        if (!sources.source || !sources.omit) throw Error("missing ocean reflection");
        for (let i = 0; i < sources.source.length; i++) {
          if (i % 4 === 3) continue;
          const v = sources.source[i],
            t = sources.omit[i];
          if (v) nz++;
          if (v !== t) {
            changed++;
            peak = Math.max(peak, Math.abs(T.DataUtils.fromHalfFloat(v) - T.DataUtils.fromHalfFloat(t)));
          }
        }
        return {
          backend,
          actor: e.getSceneEvidence().avatarId,
          position: camera.position.toArray(),
          rows: rows.slice(8, 28),
          frames,
          proof: rows.slice(-2),
          mirror: { width: rt.width, height: rt.height, halfFloat: rt.texture.type === T.HalfFloatType, nz, changed, peak },
        };
      }, name === "check");
      const pixels = [];
      for (const mode of ["source", "omit"]) {
        const bytes = Buffer.from(data.frames[mode].split(",")[1], "base64");
        fs.writeFileSync(path.join(out, name + "-" + mode + ".png"), bytes);
        pixels.push(require("pngjs").PNG.sync.read(bytes).data);
      }
      delete data.frames;
      let changed = 0,
        peak = 0;
      for (let i = 0; i < pixels[0].length; i++) {
        const d = Math.abs(pixels[0][i] - pixels[1][i]);
        if (d) changed++;
        peak = Math.max(d, peak);
      }
      data.diff = { changed, peak };
      report[name] = data;
      fs.writeFileSync(path.join(out, "reflections.json"), JSON.stringify(report, null, 2));
      console.log(name, data.position, data.actor, data.mirror, data.diff, data.proof[0].mirror, data.proof[1].skips);
      assert.ok(data.mirror.nz > 100 && data.mirror.halfFloat);
      if (name === "check") assert.ok(data.mirror.changed > 0);
      assert.deepEqual(data.proof[0].primary, data.proof[1].primary);
      assert.deepEqual(data.proof[0].sun, data.proof[1].sun);
    }
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
