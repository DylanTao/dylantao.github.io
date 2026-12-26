// Capture the actual seven loading pens with the same simulated work schedule.
// The dry study draws real geometry on a canvas. Encode a fixed 24 frames/s offline so a busy machine cannot change a beat. Use --live for the noon WebGL handoff.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const root = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080";
const baseline = process.argv.includes("--baseline"),
  live = process.argv.includes("--live");
const out = path.resolve(".jekyll-cache/visual-qa/pens", process.argv[2] || "study");
const moduleName = "/assets/js/home-scene/loading-sketch";
const ids = ["realistic", "cosmic", "field-guide", "pencil", "paint", "thermal", "silkscreen"];
async function drawPens(page) {
  const report = await page.evaluate(
    async ({ moduleName, ids }) => {
      const { createSketchEngine, loadSketches } = await import(moduleName + "-core.mjs");
      const model = new URL("/assets/models/home/loading-sketch.json", location.origin).href;
      const store = {},
        readings = {};
      let focus;
      await new Promise((resolve) => {
        const loader = loadSketches(model, {
          onIndex: (idx) => {
            focus = idx.focus;
          },
          onDrawing: (view, drawing, plan) => {
            store[view] = { drawing, plan };
            if (store.outside && store.kitchen) resolve();
          },
        });
        loader.want("outside");
        loader.want("kitchen");
      });
      const film = document.createElement("canvas");
      const w = 300,
        h = 240,
        samples = [180, 600, 1450, 1700, 2070, 2330, 2970, 3580];
      film.width = 3 * w;
      film.height = ids.length * h;
      const g = film.getContext("2d");
      function advance(e, t) {
        if (t === 0) e.progress({ house: 1, coast: 0.7 });
        if (t === 1400) {
          e.stage("room", "kitchen");
          e.progress({ room: 0.55 });
        }
        if (t === 2200) {
          e.stage("lighting", "kitchen");
          e.progress({ view: 0.55 });
        }
        if (t === 2800) e.finish();
        e.tick(t);
      }
      function makePen(medium, i) {
        window.siteArt.set(medium, false);
        const drawing = document.createElement("canvas");
        drawing.width = 400;
        drawing.height = 320;
        const theme = getComputedStyle(document.querySelector("[data-home-desk-scene]"));
        const paper = getComputedStyle(document.body).backgroundColor;
        const ink = theme.getPropertyValue("--world-ink").trim() || theme.getPropertyValue("--home-ink").trim() || theme.color;
        const engine = createSketchEngine(drawing.getContext("2d"), {
          medium,
          ink,
          focus,
          width: 400,
          height: 320,
          daylight: 0.45,
          accent: medium === "pencil" ? "#505050" : "#c46a2c",
        });
        for (const [key, { drawing: view, plan }] of Object.entries(store)) engine.add(key, view, plan);
        return { engine, drawing, paper, ink, name: window.siteArt.worlds[i].name };
      }
      for (const [row, medium] of ids.entries()) {
        const { drawing: view, engine: e, paper } = makePen(medium, row);
        const values = [];
        for (let t = 0; t <= 3600; t += 10) {
          advance(e, t);
          const state = e.state();
          if (state.drawn > state.allowed + 0.0001) throw new Error(medium + " raced ahead");
          if (samples.includes(t)) values.push(state.drawn);
          const col = [180, 1700, 2330].indexOf(t);
          if (col >= 0) {
            g.fillStyle = paper;
            g.fillRect(col * w, row * h, w, h);
            g.drawImage(view, col * w, row * h, w, h);
          }
        }
        readings[medium] = values;
      }
      // These small canvas recordings use simulation time. Requests, the WebGL first frame and the
      // CSS handoff are tested separately by noon().
      const movie = document.createElement("canvas");
      movie.width = 4 * 240;
      movie.height = 2 * 220;
      const mg = movie.getContext("2d");
      const strokes = ids.map(makePen);
      const jpeg = [];
      let t = 0;
      for (let frame = 0; frame <= 87; frame++) {
        const at = (frame * 1000) / 24;
        for (; t <= Math.min(3600, at); t += 10) for (const { engine } of strokes) advance(engine, t);
        mg.fillStyle = "#f0ede7";
        mg.fillRect(0, 0, movie.width, movie.height);
        for (const [i, { drawing, paper, ink, name }] of strokes.entries()) {
          const x = (i % 4) * 240,
            y = Math.floor(i / 4) * 220;
          mg.fillStyle = paper;
          mg.fillRect(x, y, 240, 220);
          mg.drawImage(drawing, x, y, 240, 192);
          mg.fillStyle = ink;
          mg.font = "bold 14px Arial";
          mg.fillText(name, x + 12, y + 205);
        }
        mg.fillStyle = "#302a22";
        mg.font = "bold 18px Arial";
        mg.fillText("The loading drawing", 744, 315);
        mg.font = "14px Arial";
        mg.fillText(t < 1400 ? "The coast" : t < 2800 ? "The kitchen" : "The last lines", 744, 344);
        mg.fillRect(744, 368, 180 * Math.min(1, t / 3600), 2);
        jpeg.push(movie.toDataURL("image/jpeg", 0.985));
      }
      return { strip: film.toDataURL(), samples, readings, jpeg };
    },
    { moduleName, ids }
  );
  fs.writeFileSync(path.join(out, "pens.png"), Buffer.from(report.strip.split(",")[1], "base64"));
  const input = Buffer.concat(report.jpeg.map((data) => Buffer.from(data.split(",")[1], "base64")));
  execFileSync(
    process.env.FFMPEG || "ffmpeg",
    [
      "-hide_banner",
      "-loglevel",
      "error",
      "-f",
      "image2pipe",
      "-framerate",
      "24",
      "-vcodec",
      "mjpeg",
      "-i",
      "pipe:0",
      "-an",
      "-c:v",
      "libvpx-vp9",
      "-b:v",
      "0",
      "-crf",
      "18",
      "-threads",
      "2",
      "-deadline",
      "realtime",
      "-cpu-used",
      "5",
      "-pix_fmt",
      "yuv420p",
      "-y",
      path.join(out, "pens.webm"),
    ],
    { input }
  );
  delete report.strip;
  delete report.jpeg;
  return report;
}
async function schedules(page) {
  return page.evaluate(
    async ({ ids, moduleName }) => {
      const { createLoadingSketch } = await import(moduleName + ".mjs");
      const results = {};
      for (const medium of ids) {
        window.siteArt.set(medium, false);
        const host = document.createElement("div");
        host.style.cssText = "position:fixed;top:0;left:0;width:400px;height:320px;";
        const frame = document.createElement("div");
        host.append(frame);
        document.body.append(host);
        const sketch = createLoadingSketch(host);
        sketch.cover(frame);
        const pen = host.querySelector("canvas");
        getComputedStyle(frame).opacity;
        getComputedStyle(pen).opacity;
        sketch.finish();
        results[medium] = [frame.style.transition, pen.style.transition];
        sketch.dispose();
        const still = createLoadingSketch(host, { reduced: true });
        still.cover(frame);
        still.finish();
        if (host.querySelector("canvas") || frame.style.opacity) throw new Error("reduced motion delayed " + medium);
        host.remove();
      }
      window.siteArt.set("pencil", false);
      const host = document.createElement("div"),
        frame = document.createElement("div");
      host.dataset.activity = "breakfast";
      host.style.cssText = "position:fixed;top:0;left:0;width:400px;height:320px;";
      host.append(frame);
      document.body.append(host);
      const drawing = createLoadingSketch(host);
      drawing.cover(frame);
      const line = host.querySelector("canvas");
      getComputedStyle(line).opacity;
      getComputedStyle(frame).opacity;
      drawing.finish();
      const fades = [...frame.getAnimations(), ...line.getAnimations()];
      if (fades.length !== 2) throw new Error("expected two opacity transitions");
      for (const fade of fades) fade.pause();
      results.breakfast = [120, 240, 360, 480, 595].map((t) => {
        for (const fade of fades) fade.currentTime = t;
        return [t, +getComputedStyle(line).opacity, +getComputedStyle(frame).opacity];
      });
      drawing.dispose();
      host.remove();
      return results;
    },
    { ids, moduleName }
  );
}
async function noon(page) {
  const scene = page.locator("[data-home-desk-scene]");
  const requests = [];
  page.on("request", (r) => {
    if (r.url().includes("/models/home/loading-sketch")) requests.push(new URL(r.url()).pathname);
  });
  await scene.evaluate((host) => {
    const records = (window.penFrames = []);
    let prior;
    const watch = () => {
      const line = host.querySelector(".home-world-sketch"),
        world = host.querySelector("canvas.home-desk-corner-canvas");
      if (line && !window.penBackend) {
        try {
          line.getContext("2d");
          window.penBackend = "page";
        } catch {
          window.penBackend = "worker";
        }
      }
      const frame = {
        time: Math.round(performance.now()),
        room: line?.dataset.sketchDrawing,
        activity: host.dataset.activity,
        state: host.dataset.sceneState,
        stage: host.dataset.loadingStage,
        drawn: line?.dataset.sketchDrawn,
        allowed: line?.dataset.sketchAllowed,
        pen: line ? +getComputedStyle(line).opacity : null,
        frame: world ? +getComputedStyle(world).opacity : null,
        mode: line?.style.mixBlendMode,
        transition: line?.style.transition,
      };
      if (!prior || frame.time - prior.time > 90 || frame.room !== prior.room || frame.state !== prior.state) {
        records.push(frame);
        prior = frame;
      }
      if (frame.state !== "ready" || line) requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
  });
  await page.locator('[data-home-desk-mode="3d"]').click();
  await scene.scrollIntoViewIfNeeded();
  const shot = async (name) => {
    const box = await scene.boundingBox();
    await page.screenshot({ clip: box, path: path.join(out, name + ".png") });
  };
  await page.waitForFunction(
    () => window.penFrames.some((f) => f.room === "outside" && Number(f.drawn) > 0.04) || window.penFrames.at(-1)?.state === "ready",
    null,
    { timeout: 125000 }
  );
  await shot("coast");
  await page.waitForFunction(
    () => window.penFrames.some((f) => f.room === "kitchen" && Number(f.drawn) > 0.35) || window.penFrames.at(-1)?.state === "ready",
    null,
    { timeout: 145000 }
  );
  await shot("kitchen");
  await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]").dataset.sceneState === "ready", null, { timeout: 180000 });
  await shot("arrival");
  await page.waitForTimeout(1120);
  await shot("crossfade");
  await scene.locator(".home-world-sketch").waitFor({ state: "detached", timeout: 15000 });
  await shot("frame");
  const frames = await page.evaluate(() => window.penFrames);
  fs.writeFileSync(path.join(out, "frames.json"), JSON.stringify(frames, null, 2));
  const actual = await scene.evaluate((host) => ({
    room: host.getSceneEvidence().currentRoom,
    activity: host.dataset.activity,
    opacity: getComputedStyle(host.querySelector("canvas.home-desk-corner-canvas")).opacity,
  }));
  const snapshot = {
    requests,
    actual,
    drawings: [...new Set(frames.map((f) => f.room).filter(Boolean))],
    transition: frames.find((f) => f.transition)?.transition,
    backend: await page.evaluate(() => window.penBackend),
  };
  console.log(snapshot);
  assert.equal(actual.room, "kitchen");
  assert.equal(actual.activity, "breakfast");
  assert.equal(actual.opacity, "1");
  assert.ok(snapshot.drawings.includes("kitchen") && !snapshot.drawings.includes("study"));
  assert.ok(frames.every((f) => !f.drawn || Number(f.drawn) <= Number(f.allowed)));
  return snapshot;
}
async function run() {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: live ? ["--use-angle=d3d11", "--ignore-gpu-blocklist"] : ["--disable-gpu"] });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1, timezoneId: "America/Los_Angeles" });
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 320));
    });
    await page.clock.setFixedTime(new Date("2026-10-23T12:00:00-07:00"));
    await page.addInitScript(() => localStorage.setItem("coastal-home-visited", "1"));
    await page.route(/\/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
    await page.route(/\/assets\/js\/home-scene\/loading-sketch[^/]*\.mjs/, (r) => {
      const f = new URL(r.request().url()).pathname.slice(1);
      const source = baseline ? execFileSync("git", ["show", "703933734:" + f], { encoding: "utf8" }) : fs.readFileSync(f, "utf8");
      return r.fulfill({ body: source, contentType: "text/javascript" });
    });
    await page.goto(root + "/?look=pencil&cinematic=live&sound=0", { waitUntil: "load" });
    const report = live ? await noon(page) : { ...(await drawPens(page)), schedules: await schedules(page) };
    if (!baseline && !live) {
      assert.equal(new Set(Object.values(report.readings).map((a) => a[0])).size, 7);
      assert.equal(new Set(ids.map((id) => report.schedules[id].join(" "))).size, 7);
      for (const [time, pen, frame] of report.schedules.breakfast) assert.ok(Math.abs(pen + frame - 1) < 0.01, time + " ms");
    }
    await page.waitForTimeout(200);
    fs.writeFileSync(path.join(out, "results.json"), JSON.stringify({ report, errors }, null, 2));
    console.log({ report, errors });
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
