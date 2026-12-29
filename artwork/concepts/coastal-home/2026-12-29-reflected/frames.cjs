const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const out = path.join(process.env.OUT, "captures");
const geometry = process.argv.includes("--geometry");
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

    if (geometry) await p.addInitScript({ path: path.resolve(__dirname, "../2026-12-29-mirror-geometry/capture.js") });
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
    const ref = fs.readFileSync("assets/js/home-scene/reflection.mjs", "utf8").replaceAll("\r\n", "\n");
    assert.equal(ref.split("renderer.render(scene, mirror);").length, 2);
    hashes["reflection.mjs"] = hash(ref);
    await p.route(/\/reflection\.mjs(?:\?|$)/, (r) =>
      r.fulfill({
        contentType: "text/javascript",
        body: ref.replace(
          "renderer.render(scene, mirror);",
          (geometry ? "window.captureMirror(renderer,scene,mirror,target);" : "$&") +
            " window.realMirror={frame:captures+1, target,proj:textureMatrix.toArray(), back:worldFromClip.toArray(), eye:camera.position.toArray(), clip:new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).toArray(), mix:uniforms.reflectionStrength.value};"
        ),
      })
    );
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

    await host.evaluate(async (e) => {
      const T = await import("/assets/js/three.module.min.js");
      const { renderer } = e.labScene;
      e.labScene.setTemporalEnabled(false);
      e.labScene.stepResolution(1);

      // Capture a resolved depth texture as four exact bytes per float. The shader
      // runs after all timings and after encoding the final canvas for comparison.
      const inspect = new T.Scene(),
        camera2 = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const shader = new T.RawShaderMaterial({
        glslVersion: T.GLSL3,
        depthWrite: false,
        depthTest: false,
        uniforms: { layer: { value: null } },
        vertexShader: "in vec3 position; void main(){gl_Position=vec4(position.xy,0.,1.);}",
        fragmentShader:
          "precision highp float;precision highp int;uniform highp sampler2D layer;out vec4 rgba; void main(){uint q=floatBitsToUint(texelFetch(layer,ivec2(gl_FragCoord.xy),0).r);rgba=vec4(q&255u,(q>>8u)&255u,(q>>16u)&255u,q>>24u)/255.;}",
      });
      inspect.add(new T.Mesh(new T.PlaneGeometry(2, 2), shader));
      const readback = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
      function readDepth(target) {
        const old = renderer.getRenderTarget();
        if (!target.depthTexture) throw Error("no composer depth texture");
        const { width: w, height: h } = target;
        readback.setSize(w, h);
        shader.uniforms.layer.value = target.depthTexture;
        renderer.setRenderTarget(readback);
        renderer.render(inspect, camera2);
        const out = new Uint8Array(w * h * 4);
        renderer.readRenderTargetPixels(readback, 0, 0, w, h, out);
        renderer.setRenderTarget(old);
        return new Uint32Array(out.buffer);
      }
      function readHDR(target) {
        if (target.texture.type !== T.HalfFloatType) throw Error("unsupported HDR capture");
        const data = new Uint16Array(target.width * target.height * 4);
        renderer.readRenderTargetPixels(target, 0, 0, target.width, target.height, data);
        return data;
      }
      window.trialEnd = () => {
        const m = window.realMirror,
          request = window.readReflection;
        if (!request || !m || request.after >= m.frame) return;
        window.readReflection = null;
        try {
          const { target, ...meta } = m;
          const full = renderer.domElement.toDataURL().split(",")[1];
          const gl = renderer.getContext();
          const hdr = readHDR(target),
            raw = readDepth(target);
          const depth = new Float32Array(raw.buffer);
          const solid = depth.reduce((count, d) => count + (d < 0.99998), 0);
          if (!depth.every((v) => v >= 0 && v <= 1) || !solid) throw Error("Empty or invalid depth");
          request.ok({
            snapshot: request.snapshot,
            ...meta,
            w: target.width,
            h: target.height,
            solid,
            full,
            nearest: target.depthTexture.magFilter === T.NearestFilter,
            backend: gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL),
            hdr: new Uint8Array(hdr.buffer).toBase64(),
            depth: new Uint8Array(raw.buffer).toBase64(),
          });
        } catch (error) {
          request.fail(error);
        }
      };
    });
    const data = [];
    const check = process.argv.includes("--check");
    const count = check ? 17 : 8;
    for (let i = 0; i < count; i++) {
      if (geometry && !(check ? [0, 16] : [0, 2, 7]).includes(i)) continue;
      const phase = i / (count - 1),
        seconds = check ? 3 + phase * 2 : 1.5 + phase * 1.4;
      const eye = check ? [5.8 - 12 * phase, -5.8 + 0.92 * phase, -36.7 - 2 * phase] : [10 - 4 * phase, -5.1 - 0.8 * phase, -42 + 5 * phase],
        focus = [2, -4.8, -12];
      const [x, y, z] = eye.map((v, i) => v - focus[i]),
        radius = Math.hypot(x, y, z);
      await host.evaluate(
        (e, pose) => {
          if (!e.labScene.captureSurfTime(pose.seconds)) throw Error("Time");
          e.setLabCamera(pose.cam);
        },
        { seconds, cam: { target: focus, radius, fov: 48, yaw: Math.atan2(x, z), pitch: Math.asin(y / radius) } }
      );
      await frame(i ? 3 : 17);
      const { full, hdr, depth, snapshot, ...meta } = await host.evaluate(
        (e) =>
          new Promise((ok, fail) => {
            const req = (window.readReflection = { ok, fail, after: window.realMirror?.frame || 0 });
            function until() {
              if (window.readReflection === req) {
                e.labScene.requestFrame();
                requestAnimationFrame(until);
              }
            }
            until();
            setTimeout(() => {
              if (window.readReflection === req) fail(Error("No new mirror"));
            }, 9500);
          })
      );
      for (const [ext, src] of Object.entries({ png: full, hdr, depth })) fs.writeFileSync(path.join(out, i + "." + ext), Buffer.from(src, "base64"));
      if (geometry) {
        for (const [key, field] of [
          ["calls", "dc"],
          ["triangles", "dt"],
        ])
          assert.equal(
            snapshot[key],
            snapshot.draws.reduce((sum, d) => sum + d[field], 0),
            key
          );
        fs.writeFileSync(path.join(out, i + ".json"), JSON.stringify({ w: meta.w, h: meta.h, ...snapshot }));
        console.log(snapshot.calls, snapshot.triangles, snapshot.arrays.length);
      }
      console.log(i, meta.w, meta.h, meta.frame, meta.solid, meta.eye, meta.nearest);
      assert(Math.hypot(...eye.map((v, j) => v - meta.eye[j])) < 0.001 && meta.mix === 1 && meta.nearest);
      assert(/NVIDIA/.test(meta.backend));
      if (i) assert(meta.frame > data.at(-1).frame);
      data.push({ ...meta, seconds, phase });
    }
    assert.deepEqual(errors, []);
    fs.writeFileSync(path.join(out, "frames.json"), JSON.stringify({ hashes, data }, null, 2));
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
