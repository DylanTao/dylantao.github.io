const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const out = process.env.OUT;
assert(out && !fs.existsSync(out));
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const p = await b.newPage({
      viewport: { width: 1600, height: 900 },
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
    // Leave the minified served controller in place. Export only camera and renderer
    // handles to our lab page and add callbacks at the two existing frame boundaries.
    const crypto = require("node:crypto");
    const hashes = {};
    const hash = (s) => crypto.createHash("sha256").update(s).digest("hex");
    await p.route(/\/(?:sea-optics|environment|pacific-underwater|ocean-spectrum|controller)\.mjs(?:\?|$)/, async (r) => {
      const response = await r.fetch();
      const src = await response.text(),
        name = path.basename(new URL(r.request().url()).pathname);
      hashes[name] = hash(src);
      let body = src;
      if (name === "controller.mjs") {
        const render = src.match(/([\w$]+)\.info\.reset\(\);/)[1];
        const camera = src.match(/\.updateUnderwater\(([\w$]+),/)[1];
        // The orbit camera clamps the eye 32 cm above the mean sea. Place an
        // inspection camera immediately before normal water classification.
        body = body
          .replace(/\.updateUnderwater\(([\w$]+),/, (_, cam) => ".updateUnderwater((window.placeSeaEye?.(" + cam + ")," + cam + "),")
          .replace(".info.reset();", ".info.reset();window.trialStart?.();")
          .replace(/(finally\s*\{\s*[\w$]+\?\.end\(\);)(?=\s*[\w$]+\.matrixWorldAutoUpdate)/, "$1window.trialEnd?.();")
          .replace(/\.labScene\s*=\s*\{/, () => ".labScene={get renderer(){return " + render + "},get camera(){return " + camera + "},");
        assert(body.includes("trialStart") && body.includes("trialEnd") && body.includes("get renderer()"));
      }
      await r.fulfill({ response, body });
    });
    await p.addInitScript(() => {
      const proto = WebGL2RenderingContext.prototype,
        shaderSource = proto.shaderSource,
        attachShader = proto.attachShader;
      const programs = new WeakMap(),
        shaders = new WeakMap();
      const old = "vec2 i = floor(p), f = fract(p), s =";
      window.waterLab = { programs, mode: "original", compiled: [] };
      proto.shaderSource = function (shader, source) {
        if (source.includes("float seaNoise(vec2 p) {") && source.includes(old)) {
          const mode = window.waterLab.mode;
          if (mode === "coherent") source = source.replace(old, "vec2 i = floor(p), f = clamp(p-vec2(ivec2(i)),0.,1.), s =");
          if (mode === "boundary")
            source = source.replace(
              "uvec2 c = uvec2(ivec2(i) + 65536);",
              "vec2 distanceToEdge=abs(p-round(p));if(min(distanceToEdge.x,distanceToEdge.y)<.0001)return .123;uvec2 c=uvec2(ivec2(i)+65536);"
            );
          const label = source.includes("reefFocusAt(") ? "reef" : source.includes("oceanRipples(") ? "waves" : "other";
          shaders.set(shader, { mode, label });
          window.waterLab.compiled.push({ mode, label, chars: source.length });
        }
        return shaderSource.call(this, shader, source);
      };
      proto.attachShader = function (program, shader) {
        if (shaders.has(shader)) programs.set(program, shaders.get(shader));
        return attachShader.call(this, program, shader);
      };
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

    await host.evaluate((e) => {
      const lab = e.labScene,
        { renderer } = lab,
        t = window.waterLab;
      lab.setTemporalEnabled(false);
      lab.stepResolution(1);
      const gl = renderer.getContext();
      t.backend = gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
      const draw = renderer.renderBufferDirect;
      const tracked = new Map();
      renderer.renderBufferDirect = function (c, s, g, m) {
        const out = draw.apply(this, arguments);
        const program = this.properties.get(m)?.currentProgram?.program;
        const hit = program && t.programs.get(program);
        if (hit) {
          if (!tracked.has(m)) {
            const source = m.customProgramCacheKey;
            tracked.set(m, source);
            m.customProgramCacheKey = function () {
              return source.call(this) + (t.mode === "original" ? "" : "-cell-" + t.mode);
            };
          }
          const key = hit.label + "-" + hit.mode;
          if (t.calls) t.calls[key] = (t.calls[key] || 0) + 1;
        }
        return out;
      };
      t.switchTo = (mode) => {
        if (mode !== t.mode) {
          t.mode = mode;
          for (const m of tracked.keys()) m.needsUpdate = true;
        }
        lab.requestFrame();
      };
      window.trialStart = () => {
        t.calls = {};
      };
      window.trialEnd = () => {
        if (!t.pending) return;
        const next = t.pending;
        t.pending = null;
        next({
          frame: renderer.domElement.toDataURL(),
          calls: t.calls,
          materials: tracked.size,
          backend: t.backend,
          triangles: renderer.info.render.triangles,
          draws: renderer.info.render.calls,
          eye: lab.camera.position.toArray(),
          depth: lab.camera.userData.pacificDepth,
          submerged: Boolean(e.getSceneEvidence().underwater?.submerged),
        });
      };
    });
    const results = {};
    for (const [name, eye, focus, fov] of [
      ["offshore", [-2, -3.55, -43], [1.2, -7.35, -50.6], 36],
      ["bay", [10, -5.1, -42], [2, -4.8, -12], 48],
      ["reef", [-4, -8.94, -39], [-5, -10.8, -34.5], 55],
    ]) {
      if (name === "reef")
        await host.evaluate(
          (e, { eye, focus }) => {
            window.placeSeaEye = (c) => {
              c.position.fromArray(eye);
              c.lookAt(...focus);
              c.updateMatrixWorld(true);
            };
          },
          { eye, focus }
        );
      const [x, y, z] = eye.map((v, i) => v - focus[i]),
        radius = Math.hypot(x, y, z);
      await host.evaluate((e, pose) => e.setLabCamera(pose), { target: focus, radius, fov, yaw: Math.atan2(x, z), pitch: Math.asin(y / radius) });
      await frame(9);

      if (name === "reef")
        await p.waitForFunction(
          () => {
            const e = document.querySelector("[data-home-desk-scene]");
            e.labScene.requestFrame();
            return e.getSceneEvidence().underwater?.submerged;
          },
          null,
          { timeout: 13000 }
        );
      await frame(15);
      const frames = [],
        stats = [];
      for (const mode of ["original", "original", "coherent", "coherent", "boundary", "original"]) {
        await host.evaluate((e, mode) => window.waterLab.switchTo(mode), mode);
        await frame(3);
        const data = await host.evaluate(
          (e) =>
            new Promise((resolve) => {
              window.waterLab.pending = resolve;
              e.labScene.requestFrame();
            })
        );
        const bytes = Buffer.from(data.frame.split(",")[1], "base64");
        fs.writeFileSync(path.join(out, name + "-" + frames.length + "-" + mode + ".png"), bytes);
        frames.push(require("pngjs").PNG.sync.read(bytes));
        delete data.frame;
        stats.push({ mode, ...data });
        console.log(name, mode, data.calls, data.submerged, data.materials, data.eye);
      }

      const { width, height } = frames[0];
      function compare(a, b) {
        const x = frames[a].data,
          y = frames[b].data,
          z = frames[4].data;
        let changed = 0,
          over2 = 0,
          peak = 0,
          sum = 0,
          inBand = 0,
          at = [0, 0];
        for (let i = 0; i < x.length; i += 4) {
          let max = 0,
            marked = false;
          for (let k = i; k < i + 3; k++) {
            const v = Math.abs(x[k] - y[k]);
            max = Math.max(max, v);
            sum += v;
            if (x[k] !== z[k]) marked = true;
          }
          if (max) {
            changed++;
            if (marked) inBand++;
            if (max > 2) over2++;
          }
          if (max > peak) {
            peak = max;
            at = [(i / 4) % width, Math.floor(i / 4 / width)];
          }
        }
        return { changed, inBand, over2, peak, at, mae: sum / (width * height * 3) };
      }
      const controls = [compare(0, 1), compare(2, 3), compare(0, 5)];
      const diff = compare(1, 2),
        band = compare(1, 4);
      console.log(
        name,
        stats[0].backend,
        width,
        height,
        controls.map((d) => d.changed),
        diff,
        band
      );
      results[name] = { width, height, stats, controls, diff, band };
      const compiled = await host.evaluate(() => window.waterLab.compiled);
      fs.writeFileSync(path.join(out, "living.json"), JSON.stringify({ hashes, browser: b.version(), results, compiled, errors }, null, 2));
    }
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
