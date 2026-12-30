// Compare the live sky with and without the height bound, using the same maps and camera.
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const [out, ...rest] = process.argv.slice(2);
const opt = Object.fromEntries(
  rest.map((a) => {
    const m = a.match(/^--([^=]+)(?:=([\s\S]*))?$/);
    return [m[1], m[2] ?? true];
  })
);
const base = (opt.base || "http://127.0.0.1:8080").replace(/\/$/, "");
const looks = (opt.looks || "realistic").split(",");
const views = JSON.parse(fs.readFileSync(path.join(__dirname, "../2026-12-30-stone-and-water/views.json"), "utf8"));
const minutes = String(opt.minute || 17 * 60 + 25)
  .split(",")
  .map(Number);
const date = opt.date || "2026-10-16T12:00:00-07:00";
const W = Number(opt.w || 1200),
  H = Number(opt.h || 630),
  DPR = Number(opt.dpr || 2);
const settle = Number(opt.settle || 3200);
const hide =
  "[data-home-world-controls],[data-world-immersive-bar],.home-world-hint,.duh-companion,.home-world-crosshair,[data-world-cue],.home-world-status,.theme-toggle,[data-theme-toggle],#navbar,header.header,.navbar{visibility:hidden!important}";

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const t0 = Date.now();
  const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu-rasterization"] });
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR, reducedMotion: "reduce" });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("coastal-home-first-arrival", "1");
    } catch (e) {}
  });
  const page = await ctx.newPage();
  const warnings = [],
    errors = [];
  page.on("console", (m) => {
    if (m.text().includes("WebGLProgram")) warnings.push(m.text().slice(0, 320));
  });
  await page.route(/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "application/javascript" }));
  await page.route(/\/environment\.mjs(\?.*)?$/, (r) => {
    const text = fs.readFileSync("assets/js/home-scene/environment.mjs", "utf8");
    const key = "sky.onBeforeRender = (_renderer, _scene, camera) => {";
    if (!text.includes(key)) throw Error("sky hook");
    r.fulfill({
      contentType: "text/javascript",
      body: text.replace(
        key,
        key +
          "if(camera.isPerspectiveCamera&&!camera.isCubeCamera&&camera.userData?.seaClipHeight==null)window.studySky={r:_renderer,cam:camera,sky,T:THREE};"
      ),
    });
  });
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => m.type() === "error" && errors.push("console: " + m.text().slice(0, 160)));
  await page.clock.setFixedTime(new Date(date));
  await page.goto(`${base}/?scene-lab=1&sound=0&look=${looks[0]}&quality=${opt.quality || "high"}`, { waitUntil: "domcontentloaded" });
  await page.locator('[data-home-desk-mode="3d"]').click();
  const scene = page.locator("[data-home-desk-scene]"),
    ui = page.locator("[data-home-world-controls]");
  await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 105000 });
  console.log("READY", Date.now() - t0);
  const setMinute = async (minute) => {
    await ui.locator("[data-world-lab]").evaluate((e) => (e.open = true));
    await ui.locator("[data-world-time]").evaluate((input, value) => {
      input.value = String(value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }, minute);
    await ui.locator("[data-world-lab]").evaluate((e) => (e.open = false));
  };
  await ui.locator("[data-world-lab]").evaluate((e) => (e.open = true));
  const visitRoom = async (room) => {
    await ui.locator("[data-world-lab]").evaluate((e) => (e.open = true));
    await ui
      .locator('[data-world-room="' + room + '"]')
      .first()
      .evaluate((el) => el.click());
    await ui.locator("[data-world-lab]").evaluate((e) => (e.open = false));
    await page.waitForFunction(
      (id) => {
        const el = document.querySelector("[data-home-desk-scene]"),
          ev = el.getSceneEvidence();
        el.labScene.requestFrame();
        return ev.currentRoom === id && !ev.traveling;
      },
      room,
      { timeout: 50000 }
    );
  };
  await visitRoom("overview");
  await setMinute(minutes[0]);
  await scene.scrollIntoViewIfNeeded();
  await page.locator("[data-world-fullscreen]").first().click();
  await page.waitForTimeout(3000);
  views.lagoon = { room: "outside", camera: { target: [6, 3, -16], yaw: 4.15, pitch: 0.06, radius: 42, fov: 47 } };
  views.shore = { room: "outside", camera: { target: [3, -1, -2], yaw: 3.45, pitch: 0.11, radius: 31, fov: 47 } };
  for (let i = 0; i < 28; i++)
    views["path" + i] = {
      room: "outside",
      camera: { target: [3, 2, -7], yaw: (Math.PI * (i + 3.2)) / 16, pitch: 0.04 + (0.23 * (i % 3)) / 2, radius: i % 2 ? 61 : 39, fov: 49 },
    };
  views.close = { room: "study", camera: { target: [-10.96, 1.12, 4.97], yaw: 2.77, pitch: 0.24, radius: 1.25, fov: 54 } };
  const report = [];
  const gpu = await scene
    .evaluate((e) => {
      const gl = e.querySelector("canvas.home-desk-corner-canvas").getContext("webgl2"),
        ext = gl.getExtension("WEBGL_debug_renderer_info");
      return gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
    })
    .catch(() => null);
  console.log("GPU", gpu);
  if (!gpu || /swiftshader|software|llvmpipe/i.test(gpu)) throw Error("not hardware");
  for (const look of looks) {
    if (look !== looks[0] || (await scene.evaluate((e) => e.dataset.drawing)) !== look) {
      await page.evaluate((id) => siteArt.set(id, false), look);
      await page.waitForFunction((l) => document.querySelector("[data-home-desk-scene]").dataset.drawing === l, look, { timeout: 48000 });
      await page.waitForTimeout(Number(opt.lookSettle || 6000));
    }
    for (const minute of minutes) {
      if (minutes.length > 1) {
        await setMinute(minute);
        await page.waitForTimeout(1500);
      }
      for (const name of (opt.rooms || "outside,shore,lagoon,path1,path6,path9,path11,path16,path20,path23").split(",")) {
        const id = views[name]?.room || name;
        await visitRoom(id);
        const view = views[name]?.camera || null;
        const start = await scene.evaluate((e, v) => {
          const f = e.getSceneEvidence().frames;
          if (v) e.setLabCamera(v);
          return f;
        }, view);
        await page.waitForFunction(
          ({ start, minute, look, id }) => {
            const el = document.querySelector("[data-home-desk-scene]"),
              ev = el.getSceneEvidence();
            el.labScene.requestFrame();
            return (
              ev.frames >= start + 4 &&
              ev.fullscreen &&
              ev.currentRoom === id &&
              ev.daylight.minute === minute &&
              !ev.traveling &&
              ev.simulation.lightField?.ready &&
              el.dataset.drawing === look
            );
          },
          { start, minute, look, id },
          { timeout: 40000 }
        );
        await page.waitForTimeout(settle);
        const tag = await page.addStyleTag({ content: hide });
        await page.waitForTimeout(150);
        if (!report.length)
          console.log(
            "CORNERS",
            JSON.stringify(
              await page.evaluate(() =>
                [
                  [innerWidth - 30, 30],
                  [30, 30],
                  [innerWidth - 30, innerHeight - 30],
                  [30, innerHeight - 30],
                ].map(([x, y]) => {
                  const e = document.elementFromPoint(x, y);
                  return e ? e.tagName + "#" + e.id + "." + String(e.className).slice(0, 60) : null;
                })
              )
            )
          );
        const file = path.join(out, `${look}-${name}${minutes.length > 1 ? "-" + minute : ""}.png`);
        if (!name.startsWith("path") || Number(name.slice(4)) % 7 === 0) await page.screenshot({ path: file });
        const snap = await scene.evaluate(
          async (el, { size, blocks }) => {
            const { r, cam, sky, T } = window.studySky;
            if (!r || !cam || !sky) throw Error("No dome");
            const gl = r.getContext(),
              ext = gl.getExtension("EXT_disjoint_timer_query_webgl2");
            if (!ext) throw Error("timing missing");
            const target = new T.WebGLRenderTarget(size[0], size[1], { type: T.HalfFloatType, depthBuffer: false });
            const current = sky.material;
            const original = current.clone();
            original.uniforms = current.uniforms;
            const source = current.fragmentShader;
            const begin = source.indexOf("// Above both maps");
            const finish = source.indexOf("float t = 2.0;", begin);
            if (begin < 0 || finish <= begin || !source.slice(begin, finish).includes("drop * tMax")) throw Error("expected bounded farMarch");
            original.fragmentShader = source.slice(0, begin) + source.slice(finish);
            const disabled = original.clone();
            disabled.uniforms = current.uniforms;
            disabled.fragmentShader = original.fragmentShader.replace("float t = 2.0;", "return -1.0; float t = 2.0;");
            const materials = [original, current, disabled];
            const dome = new T.Mesh(sky.geometry, original);
            dome.matrixAutoUpdate = false;
            dome.frustumCulled = false;
            dome.matrix.copy(sky.matrixWorld);
            const scene = new T.Scene();
            scene.add(dome);
            const camera = cam.clone(),
              start = r.getRenderTarget();
            const prev = r.shadowMap.autoUpdate;
            const draw = (i) => {
              r.shadowMap.autoUpdate = false;
              r.setRenderTarget(target);
              dome.material = materials[i];
              r.render(scene, camera);
            };
            const read = (i) => {
              draw(i);
              const pixels = new Uint16Array(size[0] * size[1] * 4);
              r.readRenderTargetPixels(target, 0, 0, ...size, pixels);
              if (!pixels.some((v, j) => j % 4 < 3 && v > 0)) throw Error("empty sky");
              return pixels;
            };
            const u = original.uniforms;
            const summary = {
              pos: camera.position.toArray(),
              size,
              far: u.farParams.value.toArray(),
              mirror: u.atmoMirror.value,
              capture: u.atmoCapture.value,
              raster: u.atmoRasterFar.value,
            };
            if (summary.far[1] !== 1 || summary.mirror || summary.capture) throw Error(JSON.stringify(summary));
            const samples = [];
            try {
              const orig = read(0);
              const scores = [1, 2, 0].map((index) => {
                const px = read(index);
                let misses = 0,
                  peak = 0;
                for (let i = 0; i < px.length; i++)
                  if (orig[i] !== px[i]) {
                    misses++;
                    peak = Math.max(peak, Math.abs(T.DataUtils.fromHalfFloat(orig[i]) - T.DataUtils.fromHalfFloat(px[i])));
                  }
                return { misses, peak };
              });
              r.setRenderTarget(start);
              r.shadowMap.autoUpdate = prev;
              for (let b = -3; b < blocks; b++) {
                const batch = [];
                for (const j of [0, 1, 1, 0]) {
                  const m = j ^ (b & 1),
                    q = gl.createQuery();
                  gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
                  draw(m);
                  gl.endQuery(ext.TIME_ELAPSED_EXT);
                  batch.push({ m, q });
                }
                r.setRenderTarget(start);
                r.shadowMap.autoUpdate = prev;
                const last = batch[3].q;
                while (!gl.getQueryParameter(last, gl.QUERY_RESULT_AVAILABLE)) {
                  if (gl.isContextLost()) throw Error("lost");
                  await new Promise((done) => setTimeout(done, 3));
                }
                if (gl.getParameter(ext.GPU_DISJOINT_EXT)) throw Error("disjoint");
                const ms = [0, 0];
                for (const { q, m } of batch) {
                  ms[m] += gl.getQueryParameter(q, gl.QUERY_RESULT) / 2e6;
                  gl.deleteQuery(q);
                }
                if (b >= 0) samples.push(ms);
              }
              const median = (a) => a.slice().sort((a, b) => a - b)[a.length >> 1];
              return {
                ...summary,
                scores,
                ms: [0, 1].map((i) => median(samples.map((s) => s[i]))),
                wins: samples.filter(([a, b]) => b < a).length,
                samples,
              };
            } finally {
              r.shadowMap.autoUpdate = prev;
              r.setRenderTarget(start);
              target.dispose();
              original.dispose();
              disabled.dispose();
            }
          },
          { size: [W, H], blocks: Number(opt.blocks || 12) }
        );
        fs.writeFileSync(file + ".json", JSON.stringify(snap));
        if (snap.scores[0].misses || snap.scores[2].misses || !snap.scores[1].misses) throw Error("sky parity or control failed: " + name);
        console.log(name, JSON.stringify([snap.pos, snap.scores, snap.ms, snap.wins]));
        await tag.evaluate((e) => e.remove());
        const ev = await scene.evaluate((e) => {
          const all = e.getSceneEvidence?.() || {};
          return {
            camera: all.camera,
            orbit: all.cameraOrbit,
            fov: all.cameraFov,
            light: all.daylight,
            render: all.simulation.lightField?.ready,
            minute: all.daylight?.minute,
            size: [...e.querySelectorAll("canvas")].filter((x) => x.offsetWidth).map((x) => [x.width, x.height]),
            drawing: e.dataset.drawing,
            style: all.style,
            room: all.currentRoom,
            activity: all.activity,
            weather: all.weather?.kind || all.weather,
          };
        });
        report.push({ file: path.basename(file), ...ev, t: Date.now() - t0 });
        console.log("SHOT", file, JSON.stringify(ev).slice(0, 200));
      }
    }
  }
  if (errors.length) console.log("ERRORS", errors.slice(0, 8).join(" | "));
  fs.writeFileSync(path.join(out, "report.json"), JSON.stringify({ gpu, date, minutes, views, report, errors, warnings }, null, 2));
  await browser.close();
  if (errors.length) throw Error(errors.join("; "));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
