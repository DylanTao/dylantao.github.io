const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const morning = process.argv.includes("--morning");
const guarded = process.argv.includes("--guard");
const out = process.env.OUT;
assert(out && !fs.existsSync(out));
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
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
    // Leave the minified served controller in place. Export only camera and renderer
    // handles to our lab page and add callbacks at the two existing frame boundaries.
    const crypto = require("node:crypto");
    const hashes = {};
    const hash = (s) => crypto.createHash("sha256").update(s).digest("hex");
    await p.route(/\/(?:(?:realism|controller)\.mjs|three\.module\.min\.js)(?:\?|$)/, async (r) => {
      const response = await r.fetch();
      const src = await response.text(),
        name = path.basename(new URL(r.request().url()).pathname);
      hashes[name] = hash(src);
      let body = src;
      if (name === "three.module.min.js") body = instrument(src);
      if (name === "controller.mjs") {
        const render = src.match(/([\w$]+)\.info\.reset\(\);/)[1];
        const camera = src.match(/\.updateUnderwater\(([\w$]+),/)[1];
        body = body
          .replace(/\.updateUnderwater\(([\w$]+),/, (_, cam) => ".updateUnderwater((window.testEye?.(" + cam + ")," + cam + "),")
          .replace(".info.reset();", ".info.reset();window.trialStart?.();")
          .replace(/(finally\s*\{\s*[\w$]+\?\.end\(\);)(?=\s*[\w$]+\.matrixWorldAutoUpdate)/, "$1window.trialEnd?.();")
          .replace(/\.labScene\s*=\s*\{/, () => ".labScene={get renderer(){return " + render + "},get camera(){return " + camera + "},");
        assert(body.includes("trialStart") && body.includes("trialEnd") && body.includes("get renderer()"));
      }
      await r.fulfill({ response, body });
    });
    await p.clock.setFixedTime(new Date(morning ? "2026-12-25T09:30:00-08:00" : "2026-12-25T16:15:00-08:00"));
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

    const scene = await host.evaluate(async (e) => {
      const T = await import("/assets/js/three.module.min.js");
      const lab = e.labScene,
        { renderer, camera, scene } = lab;
      const gl = renderer.getContext(),
        info = renderer.info.render;
      const backend = gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
      lab.setTemporalEnabled(false);
      lab.stepResolution(1);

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

      // Only the two known garden sheets use this exception. Their shader bends
      // normals, never positions. Reject a face that approaches a silhouette, a
      // near-plane crossing or a back face. Test the actual list every frame.
      const clip = new T.Matrix4(),
        ndc = new T.Vector4();
      function unsafe(trigger, cam, rt) {
        if (!cam.isPerspectiveCamera || renderer.clippingPlanes?.length) return "projection";
        for (const { material: m, object: o, geometry: g } of trigger) {
          if (m.side !== T.DoubleSide) continue;
          if (
            !m.transparent &&
            m.depthTest &&
            m.depthWrite &&
            m.depthFunc === T.LessEqualDepth &&
            !m.stencilWrite &&
            m.colorWrite &&
            !m.alphaTest &&
            !m.alphaHash &&
            !m.polygonOffset &&
            m.blending === T.NormalBlending
          )
            continue;
          const key = o.name;
          if (
            !/^hinterland_garden_(creek|koi)_water$/.test(key) ||
            !m.customProgramCacheKey().includes("garden-water-v1") ||
            o.isSkinnedMesh ||
            o.isInstancedMesh ||
            o.isBatchedMesh ||
            o.morphTargetInfluences ||
            m.displacementMap ||
            m.wireframe ||
            !(o.matrixWorld.determinant() > 0)
          )
            return "unsupported " + key;
          const p = g.attributes.position,
            ix = g.index;
          clip.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(o.matrixWorld);
          const points = [];
          for (let i = 0; i < p.count; i++) {
            ndc.set(p.getX(i), p.getY(i), p.getZ(i), 1).applyMatrix4(clip);
            if (!(ndc.w > 0.001 && ndc.z > -0.999 * ndc.w)) return "near " + key;
            points.push([(ndc.x / ndc.w) * rt.width * 0.5, (ndc.y / ndc.w) * rt.height * 0.5]);
          }
          const vertex = (j) => points[ix ? ix.getX(j) : j];
          const n = ix ? ix.count : p.count;
          for (let j = 0; j < n; j += 3) {
            const [ax, ay] = vertex(j),
              [bx, by] = vertex(j + 1),
              [cx, cy] = vertex(j + 2);
            const x = rt.width / 2 + 2,
              y = rt.height / 2 + 2;
            if (Math.min(ax, bx, cx) > x || Math.max(ax, bx, cx) < -x || Math.min(ay, by, cy) > y || Math.max(ay, by, cy) < -y) continue;
            const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
            const longest = Math.max(Math.hypot(bx - ax, by - ay), Math.hypot(cx - ax, cy - ay), Math.hypot(cx - bx, cy - by));
            if (!(area > 0.125 * longest)) return "reverse or grazing " + key;
          }
        }
        return "";
      }
      const test = (window.txLab = {
        row: null,
        enter(r, c, o, t, list, trans, world) {
          const row = this.row;
          if (!row || c !== camera || r !== renderer || world !== scene) return false;
          row.hits++;
          this.image = o;
          this.transmission = t;
          this.before = [info.calls, info.triangles];
          const p = r.properties;
          const trigger = trans.filter((x) => x.object.layers.test(c.layers));
          row.identity = {
            camera: c.id,
            screen: [o.width, o.height],
            target: o.texture.name,
            transmission: [t.width, t.height],
            samples: [o.samples, t.samples],
            hdr: [o.texture.type, t.texture.type],
            clearAlpha: r.getClearAlpha(),
            opaque: list.length,
            refractors: trigger.map((x) => [x.material.name, x.object.name, x.material.side, x.material.transparent, x.material.depthWrite]),
          };
          const eligible =
            o.width === t.width &&
            o.height === t.height &&
            o.samples === 4 &&
            t.samples === 4 &&
            o.texture.type === t.texture.type &&
            !o.scissorTest &&
            !c.viewport &&
            o.texture.name?.startsWith("EffectComposer.") &&
            p.get(o).__webglMultisampledFramebuffer &&
            p.get(t).__webglFramebuffer;
          row.reason = this.guard && row.request ? (eligible ? unsafe(trigger, c, o) : "target") : "";
          return (row.applied = Boolean(row.request && eligible && !row.reason));
        },
        copy(r, o, t) {
          const src = r.properties.get(o).__webglMultisampledFramebuffer;
          const dst = r.properties.get(t).__webglFramebuffer;
          r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, src);
          r.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dst);
          gl.blitFramebuffer(0, 0, o.width, o.height, 0, 0, t.width, t.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
          r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
          r.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, src);
          this.row.copies++;
        },
        // Visibility proof only. Do not use these delayed answers to choose a path.
        backFace(r, c, o, m) {
          if (!this.row?.probe || c !== camera || r !== renderer || (!m.transparent && m.depthWrite)) return;
          const query = gl.createQuery();
          gl.beginQuery(gl.ANY_SAMPLES_PASSED, query);
          this.queries.push({ name: o.name, query, applied: this.row.applied });
          this.open = true;
        },
        closeBack(r, c) {
          if (this.open && c === camera && r === renderer) {
            gl.endQuery(gl.ANY_SAMPLES_PASSED);
            this.open = false;
          }
        },
        leave(r, c) {
          if (!this.row || c !== camera || r !== renderer) return;
          this.row.firstPass = [info.calls - this.before[0], info.triangles - this.before[1]];
        },
      });
      const glass = [];
      scene.traverseVisible((o) => {
        if (o.isMesh && o.material?.transmission > 0) {
          const box = new T.Box3().setFromObject(o);
          glass.push({
            object: o.name,
            name: o.material.name,
            side: o.material.side,
            center: box.getCenter(new T.Vector3()).toArray(),
            size: box.getSize(new T.Vector3()).toArray(),
          });
        }
      });
      const pixel = new Uint8Array(4);
      test.run = async function ({ warm, pairs, reverse, guarded }) {
        test.guard = guarded;
        test.queries = [];
        const rows = [],
          captures = [],
          frames = [],
          startAt = warm + pairs * 4;
        let start;
        try {
          await new Promise((resolve, reject) => {
            const timeout = setTimeout(() => reject(Error("frame capture timed out")), 90000);
            window.trialStart = () => {
              const i = rows.length;
              const request = Boolean([1, 2].includes(i % 4) !== reverse);
              test.row = { request, probe: i >= startAt, applied: false, hits: 0, copies: 0 };
              start = performance.now();
            };
            window.trialEnd = () => {
              try {
                gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
                const row = test.row;
                test.row = null;
                row.ms = Math.round((performance.now() - start) * 10) / 10;
                row.calls = info.calls;
                row.triangles = info.triangles;
                if (row.hits > 1 || (row.hits === 1 && (row.request && !row.reason) !== row.applied))
                  throw Error("Unexpected pass: " + JSON.stringify(row));
                if (!row.hits) {
                  clearTimeout(timeout);
                  resolve();
                  return;
                }
                if (rows.length >= startAt) {
                  frames.push(renderer.domElement.toDataURL());
                  captures.push({ hdr: readHDR(test.transmission), depth: readDepth(test.image) });
                }
                if (gl.getError() !== gl.NO_ERROR || gl.isContextLost()) throw Error("GL error");
                rows.push(row);
                if (rows.length === startAt + 4) {
                  clearTimeout(timeout);
                  resolve();
                } else requestAnimationFrame(() => lab.requestFrame());
              } catch (error) {
                clearTimeout(timeout);
                reject(error);
              }
            };
            lab.requestFrame();
          });
        } finally {
          delete window.trialStart;
          delete window.trialEnd;
          test.row = null;
        }
        if (!captures.length) return { skipped: true };
        function diff(a, b, key) {
          const x = captures[a][key],
            y = captures[b][key],
            hdr = key === "hdr";
          let changed = 0,
            max = 0,
            nonzero = 0,
            nonFar = 0;
          for (let i = 0; i < x.length; i++) {
            if (x[i] !== 0) nonzero++;
            if (!hdr && x[i] !== 0x3f800000) nonFar++;
            if (x[i] !== y[i]) {
              changed++;
              if (hdr) max = Math.max(max, Math.abs(T.DataUtils.fromHalfFloat(x[i]) - T.DataUtils.fromHalfFloat(y[i])));
            }
          }
          return { changed, nonzero, ...(hdr ? { max } : { nonFar }) };
        }
        const visibility = [];
        for (const { name, query, applied } of test.queries) {
          for (let j = 0; j < 16 && !gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE); j++) await new Promise(requestAnimationFrame);
          const visible = gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE) ? gl.getQueryParameter(query, gl.QUERY_RESULT) : null;
          visibility.push([name, applied, visible]);
          gl.deleteQuery(query);
        }
        return {
          visibility,
          frames,
          position: camera.position.toArray(),
          identity: rows.at(-1).identity,
          measured: rows.slice(warm, startAt).map(({ identity, ...r }) => r),
          evidence: rows.slice(startAt).map(({ identity, ...r }) => r),
          controls: [
            [0, 1],
            [0, 3],
            [1, 2],
          ].map(([a, b]) => ({ pair: [a, b], hdr: diff(a, b, "hdr"), depth: diff(a, b, "depth") })),
        };
      };
      return { backend, glass, avatar: e.getSceneEvidence().avatarId };
    });
    console.log(
      scene.backend,
      scene.glass.map((m) => [m.name, m.side, m.center.map((v) => v.toFixed(1))])
    );

    assert.match(scene.backend, /NVIDIA/);
    const report = { guarded, morning, browser: b.version(), hashes, ...scene, views: {} };
    const poses = [
      ["bay", [14, 5, -53], [14, -4, -2], 45],
      ["shore", [7, -1, -22], [8, -5, -4], 45],
      ["mid", [10.5, 2, -37.5], [11, -4.5, -3], 45],
    ];
    for (const [name, pattern, offset] of [
      ["pool", /infinity pool/i, [1.3, 1.65, -2.1]],
      ["hopper", /hopper glass/i, [0.3, 0.2, -0.52]],
      ["rill", /garden falling water/i, [-0.88, 0.35, -0.23]],
    ]) {
      const object = scene.glass.find((m) => pattern.test(m.name) && (name !== "hopper" || m.object.startsWith("kitchen")));
      if (object) poses.push([name, object.center.map((v, i) => v + offset[i]), object.center, 40]);
    }
    if (guarded) poses.push(["high", [12, 24, -43], [1, -2, 5], 47]);
    poses.push(["bay-return", [14, 5, -53], [14, -4, -2], 45]);
    for (const [name, eye, focus, fov] of poses) {
      // Bypass the outdoor orbit floor only at inspection poses. Both variants
      // use the same pose. The underside is an intentionally adversarial check.
      await host.evaluate(
        (e, { name, eye, focus }) => {
          window.testEye = ["hopper", "rill", "pond", "underpond", "horizon", "look-up"].includes(name)
            ? (c) => {
                c.position.fromArray(eye);
                c.lookAt(...focus);
                c.updateMatrixWorld(true);
              }
            : undefined;
        },
        { name, eye, focus }
      );
      const [x, y, z] = eye.map((v, i) => v - focus[i]),
        radius = Math.hypot(x, y, z);
      await host.evaluate((e, pose) => e.setLabCamera(pose), { target: focus, radius, fov, yaw: Math.atan2(x, z), pitch: Math.asin(y / radius) });
      await frame(12);
      const reverse = name === "bay-return";
      const data = await host.evaluate((e, args) => window.txLab.run(args), { warm: 8, pairs: 6, reverse, guarded });
      if (data.skipped) {
        console.log(name, "no transmission");
        continue;
      }
      const pixels = data.frames.map((v, i) => {
        const bytes = Buffer.from(v.split(",")[1], "base64");
        fs.writeFileSync(path.join(out, name + "-" + i + ".png"), bytes);
        return require("pngjs").PNG.sync.read(bytes).data;
      });
      delete data.frames;
      if (name === "bay") {
        const pond = await host.evaluate(async (e) => {
          const T = await import("/assets/js/three.module.min.js");
          const object = e.labScene.scene.getObjectByName("hinterland_garden_koi_water");
          if (!object) return null;
          return new T.Box3().setFromObject(object).getCenter(new T.Vector3()).toArray();
        });
        if (pond) {
          console.log("pond", pond);
          const [a, b, c] = pond;
          poses.splice(poses.length - 1, 0, ["pond", [a + 0.3, b + 1.5, c - 0.8], pond, 55], ["underpond", [a + 0.02, b - 0.16, c - 0.04], pond, 55]);
          if (guarded)
            poses.splice(
              poses.length - 1,
              0,
              ["horizon", [a + 0.35, b + 0.009, c - 0.8], pond, 55],
              ["look-up", [a + 0.25, b - 0.12, c - 0.35], [a + 0.23, b + 1, c - 0.38], 55]
            );
        }
      }
      function summarize(values) {
        const x = values.slice().sort((a, b) => a - b);
        return { median: (x[(x.length - 1) >> 1] + x[x.length >> 1]) / 2, p95: x[Math.ceil(0.95 * x.length) - 1] };
      }
      for (const item of data.controls) {
        const [a, b] = item.pair;
        let changed = 0,
          peak = 0,
          over = 0,
          total = 0;
        for (let i = 0; i < pixels[a].length; i += 4) {
          let mx = 0;
          for (let j = i; j < i + 3; j++) {
            const d = Math.abs(pixels[a][j] - pixels[b][j]);
            total += d;
            mx = Math.max(mx, d);
          }
          if (mx) changed++;
          if (mx > 2) over++;
          peak = Math.max(peak, mx);
        }
        item.rgb = { changed, peak, over, mae: total / (960 * 600 * 3) };
      }
      data.cost = {};
      for (const state of [false, true]) {
        const rows = data.measured.filter((r) => r.request === state);
        const field = (f) => summarize(rows.map(f));
        data.cost[state ? (guarded ? "guard" : "reuse") : "source"] = {
          applied: rows.filter((r) => r.applied).length,
          reason: rows[0].reason,
          ms: field((r) => r.ms),
          calls: field((r) => r.calls).median,
          triangles: field((r) => r.triangles).median,
          transmissionCalls: field((r) => r.firstPass[0]).median,
          transmissionTris: field((r) => r.firstPass[1]).median,
        };
      }
      data.measured = data.measured.map((r) => [Number(r.applied), r.ms, r.calls, r.triangles]);
      report.views[name] = data;
      console.log(
        name,
        JSON.stringify({
          cost: data.cost,
          count: data.identity.refractors.length,
          changed: data.controls[0],
          repeatDiff: data.controls.slice(1).map((r) => r.rgb.changed),
        })
      );
      fs.writeFileSync(path.join(out, "cost.json"), JSON.stringify({ ...report, errors }, null, 2) + "\n");
    }
    assert.deepEqual(errors, []);
    assert(report.views.bay && report.views.shore && report.views["bay-return"]);
    if (guarded) {
      const u = report.views.underpond;
      assert(u && !u.cost.guard.applied);
      assert.equal(u.controls[0].rgb.changed, 0);
      for (const v of Object.values(report.views)) {
        assert(!v.visibility.some(([n, active, visible]) => active && visible !== 0));
      }
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

// Instrument only this tab's pinned r164 renderer. Its transmission routine draws the
// opaque list, resolves and builds mips, then optionally draws back faces and resolves
// again. For selected frames draw that same list into the lit-scene MSAA framebuffer.
// Reuse its colour for the transmission sampler. Leave depth where the main draw needs it.
function instrument(text) {
  const entry = "function Ht(t,e,n,i){if(null";
  const start = text.indexOf(entry),
    end = text.indexOf("function Gt(", start);
  const part = text.slice(start, end);
  const select = "const o=M.getRenderTarget();M.setRenderTarget(r),";
  const exit = "M.toneMapping=l}";
  const call = "else s.length>0&&Ht(r,s,t,e),n&&dt.render(t),Vt(v,t,e);";
  const resolve = "tt.updateMultisampleRenderTarget(r)";
  assert(start > 0 && end > start && part.includes(select) && part.endsWith(exit) && text.includes(call));
  assert.equal(part.split(resolve).length, 3);
  const next = part
    .replace(select, "const o=M.getRenderTarget(),keepOpaque=globalThis.txLab?.enter(M,i,o,r,t,e,n);M.setRenderTarget(keepOpaque?o:r),")
    .replaceAll(resolve, "(keepOpaque?globalThis.txLab.copy(M,o,r):" + resolve + ")")
    .replace("Wt(a,n,i,o,l,c),l.side=e", "globalThis.txLab?.backFace(M,i,a,l),Wt(a,n,i,o,l,c),globalThis.txLab?.closeBack(M,i),l.side=e")
    .replace(exit, "M.toneMapping=l;globalThis.txLab?.leave(M,i);return keepOpaque}");
  return (text.slice(0, start) + next + text.slice(end)).replace(
    call,
    "else{const reused=s.length>0&&Ht(r,s,t,e);if(n&&!reused)dt.render(t);Vt(reused?{opaque:[],transmissive:s,transparent:v.transparent}:v,t,e)}"
  );
}
