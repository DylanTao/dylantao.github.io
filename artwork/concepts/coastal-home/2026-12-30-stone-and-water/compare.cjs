// Compare one toggled mirror draw on the local coast. Use --timing for paired timer queries.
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
const base = (opt.base || "http://127.0.0.1:4112/al-folio").replace(/\/$/, "");
const looks = (opt.looks || "realistic").split(",");
const views = JSON.parse(fs.readFileSync(__dirname + "/views.json", "utf8"));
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
  if (opt.alt)
    await page.route(/\/(reflection|entrance-cull)\.mjs(\?.*)?$/, (r) => {
      const file = path.join(opt.alt, path.basename(new URL(r.request().url()).pathname));
      if (!fs.existsSync(file)) return r.continue();
      return r.fulfill({ path: file, contentType: "application/javascript" });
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
      for (const name of (opt.rooms || "overview,study").split(",")) {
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
        if (opt.timing) {
          const snap = await scene.evaluate(async (e) => {
            const r = window.mirrorRenderer,
              gl = r.getContext(),
              ext = gl.getExtension("EXT_disjoint_timer_query_webgl2");
            const samples = [],
              todo = [],
              start = performance.now();
            gl.getParameter(ext.GPU_DISJOINT_EXT);
            let k = 0;
            try {
              while (samples.length < 144 && performance.now() - start < 44000) {
                await new Promise(requestAnimationFrame);
                if (gl.getParameter(ext.GPU_DISJOINT_EXT)) throw Error("disjoint");
                while (todo.length && gl.getQueryParameter(todo[0].q, gl.QUERY_RESULT_AVAILABLE)) {
                  const { q, ...s } = todo.shift();
                  const gpu = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
                  gl.deleteQuery(q);
                  samples.push({ ...s, gpu });
                }
                if (!gl.getQuery(ext.TIME_ELAPSED_EXT, gl.CURRENT_QUERY) && todo.length <= 4 && k < 144) {
                  for (let i = 0; i < 4; i++) {
                    const q = gl.createQuery(),
                      trim = (window.trimMirror = (i === 1 || i === 2) !== Boolean(k & 4));
                    gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
                    const before = performance.now();
                    window.testMirror();
                    const cpu = performance.now() - before;
                    gl.endQuery(ext.TIME_ELAPSED_EXT);
                    todo.push({ index: k++, trim, cpu, q, slot: i, calls: r.info.render.calls, ...(trim ? window.mirrorTrial() : {}) });
                  }
                  window.trimMirror = false;
                }
              }
            } finally {
              window.trimMirror = false;
              todo.forEach(({ q }) => gl.deleteQuery(q));
            }
            const stats = (trim) =>
              Object.fromEntries(
                ["cpu", "gpu", "calls"].map((key) => {
                  const sorted = samples
                    .slice(16)
                    .filter((s) => s.trim === trim)
                    .map((x) => x[key])
                    .sort((a, b) => a - b);
                  return [key, [sorted[Math.floor(sorted.length * 0.5)], sorted[Math.ceil(sorted.length * 0.95) - 1]]];
                })
              );
            return {
              summary: { canvas: [r.domElement.width, r.domElement.height], n: samples.length, before: stats(false), after: stats(true) },
              samples,
            };
          });
          fs.writeFileSync(path.join(out, "pass-" + name + ".json"), JSON.stringify(snap, null, 2));
          console.log("PASS", name, JSON.stringify(snap.summary));
          if (snap.samples.length < 144) throw Error("incomplete mirror");
        } else {
          const snap = await page.evaluate(() => window.mirrorBudget());
          fs.writeFileSync(path.join(out, "cuts-" + name + ".json"), JSON.stringify(snap, null, 2));
          console.log("CUTS", name, snap.counts.draws - snap.results[0].draws, snap.results[0].changed, snap.results[0].depthPixels);
          if (
            snap.results[0].changed ||
            snap.results[0].depthPixels ||
            snap.results.at(-1).changed ||
            snap.results.at(-1).depthPixels ||
            !snap.results.at(-2).depthPixels
          )
            throw Error("mirror drift");
        }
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
