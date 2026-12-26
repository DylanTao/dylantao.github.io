// From repo root: node artwork/concepts/coastal-home/2026-12-25-drawings/probe.cjs <new-output-folder>
// Existing Docker site, one Chromium tab. A film pose is a still, not a walk or a door-cycle test.
const { chromium } = require("playwright");
const { PNG } = require("pngjs");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const sha = (bytes) => require("node:crypto").createHash("sha256").update(bytes).digest("hex");
const base = "http://localhost:8080/";
const date = "2026-12-25T15:12:00-08:00";
const viewport = { width: 1440, height: 900 };

function cameras(m) {
  const stand = (p, height = 1.6) => {
    const [x, floor, z] = p.position;
    const eye = [x, floor + height, z];
    const h = Math.cos(p.pitch);
    return { eye, target: [x + Math.sin(p.yaw) * h, eye[1] + Math.sin(p.pitch), z + Math.cos(p.yaw) * h], fov: p.fov };
  };
  const places = m.walk.places;
  const film = m.visitorFilm.landmarks;
  // Row index 7 is 35% of the beach width. The measured profile gives both the ground and the waterline.
  const ashore = (x) => {
    const row = m.beach.samples.find(([id]) => id === x);
    const eye = [x, row[4 + 7] + 1.6, -(row[1] + 0.35 * row[2])];
    assert(eye[2] > -row[3]);
    return { eye, target: [-13.05, -3.18, -12.75], fov: 76 };
  };
  const beach = ashore(-13.5);
  const [x, z] = m.cliffLift.center;
  const mid = (m.cliffLift.stops.top.height + m.cliffLift.stops.beach.height) / 2;
  return [
    ["standing", stand(places.speakeasy)],
    ["lowered", stand(places.speakeasy, 1.2)],
    ["bench", { eye: film.listeningSeat, target: film.soundCabinet, fov: 74 }],
    // Centre line of the lower landing in bin/coastal_supper_gallery.py, just before the first tread.
    ["stair", { eye: [-7.73, 1.601, -4.69], target: [-9.3, 2.5, -8.5], fov: 76 }],
    ["table", stand(places["supper-gallery"])],
    ["cab", { eye: [x, mid + 1.55, z], target: [x, mid + 1.35, z - 3], fov: 74 }, 0.5],
    ["top", beach, 0, "outside"],
    ["middle", beach, 0.5, "outside"],
    ["bottom", beach, 1, "outside"],
    ["repeat", beach, 0, "outside"],
    ["approach", ashore(-11.5), 1, "outside"],
  ];
}

function orbit({ eye, target, fov }) {
  const [x, y, z] = eye.map((v, i) => v - target[i]);
  const radius = Math.hypot(x, y, z);
  return { target, fov, yaw: Math.atan2(x, z), pitch: Math.asin(y / radius), radius };
}

function compare(top, other) {
  const a = PNG.sync.read(top),
    b = PNG.sync.read(other);
  assert.equal(a.data.length, b.data.length);
  let count = 0,
    left = a.width,
    right = -1,
    upper = a.height,
    lower = -1;
  for (let i = 0; i < a.data.length; i += 4) {
    if ([0, 1, 2].every((k) => Math.abs(a.data[i + k] - b.data[i + k]) <= 12)) continue;
    const x = (i / 4) % a.width,
      y = Math.floor(i / 4 / a.width);
    left = Math.min(left, x);
    right = Math.max(right, x);
    upper = Math.min(upper, y);
    lower = Math.max(lower, y);
    count++;
  }
  return { changed: count, bounds: count ? [left, upper, right, lower] : null };
}

async function capture(out) {
  const raw = await (await fetch(base + "assets/models/home/manifest.json")).arrayBuffer();
  const m = JSON.parse(Buffer.from(raw).toString());
  const views = cameras(m);
  if (out === "--plan") return console.dir(views, { depth: null });
  assert(out && !fs.existsSync(out), "Choose a new folder to preserve earlier captures");
  fs.mkdirSync(out, { recursive: true });
  const report = { date, viewport, reducedMotion: true, quality: "standard", sources: {}, shots: {}, topComparisons: {}, errors: [] };
  const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu-rasterization"] });
  try {
    report.browser = browser.version();
    const page = await browser.newPage({
      viewport,
      deviceScaleFactor: 1,
      timezoneId: "America/Los_Angeles",
      reducedMotion: "reduce",
      serviceWorkers: "block",
    });
    page.on("pageerror", (e) => report.errors.push(e.message));
    page.on("console", (msg) => {
      if (msg.type() === "error" && /THREE|shader|WebGL/i.test(msg.text())) report.errors.push(msg.text());
    });
    const files = ["manifest.json", "controller.mjs", "home-shell.glb", "detail-listening-bar.glb"];
    const reads = [];
    page.on("response", (res) => {
      const key = path.basename(new URL(res.url()).pathname);
      if (files.includes(key) && res.ok())
        reads.push(
          res.body().then((b) => {
            report.sources[key] = sha(b);
          })
        );
    });
    await page.route(/https:\/\/(?:plausible\.io|www\.google-analytics\.com|www\.googletagmanager\.com)\//, (r) => r.abort());
    await page.route("**/livereload.js*", (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
    // Expose just the existing film control in this tab. All transforms come from bindCliffLift.
    await page.route("**/cliff-lift.mjs*", async (r) => {
      const response = await r.fetch(),
        src = await response.text();
      report.sources["cliff-lift.mjs"] = sha(src);
      const wrapped = src.replace("export function bindCliffLift(", "function originalLift(");
      assert.notEqual(src, wrapped);
      await r.fulfill({
        response,
        body:
          wrapped + "\nexport function bindCliffLift(...args){const lift=originalLift(...args); window.previewCab=lift.stageFilm; return lift;}\n",
      });
    });
    await page.clock.setFixedTime(new Date(date));
    await page.goto(base + "?scene-lab=1&look=realistic&sound=0&quality=standard", { waitUntil: "domcontentloaded" });
    await page.locator('[data-home-desk-mode="3d"]').click();
    const host = page.locator("[data-home-desk-scene]");
    await host.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 90000 });
    await page.locator("[data-world-fullscreen]").first().click();
    await page.addStyleTag({
      content:
        "button,[data-home-world-controls],[data-world-immersive-bar],.home-world-hint,.duh-companion,.home-world-crosshair{visibility:hidden!important}",
    });
    report.gpu = await host.evaluate((el) => {
      const gl = el.querySelector("canvas.home-desk-corner-canvas").getContext("webgl2");
      const info = gl.getExtension("WEBGL_debug_renderer_info");
      return info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL);
    });
    assert(report.gpu && !/swiftshader|llvmpipe|software/i.test(report.gpu));
    console.log("Ready", report.gpu);
    let room, cabOrigin, top;
    for (const [name, view, progress, next = "study"] of views) {
      const minute = next === "study" ? 912 : 1012;
      if (next !== room) {
        room = next;
        await page
          .locator("[data-world-time]")
          .first()
          .evaluate((el, t) => {
            el.valueAsNumber = t;
            el.dispatchEvent(new Event("input", { bubbles: true }));
          }, minute);
        await page
          .locator('[data-world-room="' + room + '"]')
          .first()
          .evaluate((el) => el.click());
      }
      const before = await host.evaluate(
        (el, { pose, progress }) => {
          const frame = el.getSceneEvidence().frames;
          if (progress != null && !window.previewCab(progress)) throw new Error("Lift unavailable");
          el.setLabCamera(pose);
          return frame;
        },
        { pose: orbit(view), progress }
      );
      const required = m.streamedDetails.filter((x) => x.places.includes(room) || x.firstFrame?.includes(room)).map((x) => x.file);
      const roots = room === "outside" ? ["coastal-hinterland", "clifftop-flora", "room-study"] : ["room-study"];
      await page
        .waitForFunction(
          ({ before, room, minute, required, roots }) => {
            const el = document.querySelector("[data-home-desk-scene]");
            const e = el.getSceneEvidence();
            el.labScene.requestFrame();
            return (
              e.frames >= before + 4 &&
              e.fullscreen &&
              e.currentRoom === room &&
              e.daylight.minute === minute &&
              !e.traveling &&
              e.simulation.lightField?.ready &&
              required.every((f) => e.loading.streamedDetails.ready.includes(f)) &&
              roots.every((k) => el.labScene.scene.getObjectByName(k)?.visible)
            );
          },
          { before, room, minute, required, roots },
          { timeout: 40000 }
        )
        .catch(async (error) => {
          console.log(
            await host.evaluate(
              (el, { required, roots }) => {
                const e = el.getSceneEvidence();
                return {
                  room: e.currentRoom,
                  minute: e.daylight?.minute,
                  eye: e.camera,
                  frames: e.frames,
                  light: e.simulation.lightField?.ready,
                  travelling: e.traveling,
                  missing: required.filter((f) => !e.loading.streamedDetails.ready.includes(f)),
                  hidden: roots.filter((k) => !el.labScene.scene.getObjectByName(k)?.visible),
                };
              },
              { required, roots }
            )
          );
          throw error;
        });
      const shot = await host.evaluate(
        async (el, { name, progress }) => {
          const e = el.getSceneEvidence(),
            world = el.labScene.scene;
          let y;
          world.traverse((o) => {
            if (y == null && o.userData.cliffLiftPart === "cab") y = o.matrixWorld.elements[13];
          });
          // A single ray to each landmark distinguishes a hidden centre from one merely lost in shade.
          // Restrict to visible architectural meshes; transparent materials can still intersect.
          const { Raycaster, Vector3 } = await import("/assets/js/three.module.min.js");
          const meshes = [];
          world.traverseVisible((o) => {
            if (o.isMesh && o.name.startsWith("core_")) meshes.push(o);
          });
          const rays = {};
          const sight = (label, aim) => {
            const origin = new Vector3(...e.camera),
              d = new Vector3(...aim).sub(origin);
            const limit = d.length() + 0.04;
            const hit = new Raycaster(origin, d.normalize(), 0.015, limit).intersectObjects(meshes, false)[0];
            rays[label] = { aim, first: hit?.object.name ?? null, distance: hit ? +hit.distance.toFixed(3) : null };
          };
          if (["standing", "lowered", "bench", "stair"].includes(name)) sight("stone", [-12.028, 1.73, -7.48]);
          if (["stair", "table"].includes(name)) {
            // Aim beside each lamp, on the tabletop rather than in the gap between the tables.
            sight("inlandTable", [-10.91, 3.768, -7.3]);
            sight("seaTable", [-10.91, 3.768, -8.43]);
          }
          if (e.currentRoom === "outside") sight("cab", [-13.51, 1.001 - 6.451 * progress, -9.32]);
          return {
            eye: e.camera,
            minute: e.daylight.minute,
            fov: e.cameraFov,
            canvas: [e.canvasWidth, e.canvasHeight],
            look: el.dataset.drawing,
            frames: e.frames,
            y,
            rays,
          };
        },
        { name, progress }
      );
      assert(Number.isFinite(shot.y));
      cabOrigin ??= shot.y;
      shot.travel = shot.y - cabOrigin;
      delete shot.y;
      report.shots[name] = { ...shot, target: view.target };
      console.log(name, shot.eye, shot.fov, shot.travel, shot.canvas, shot.rays);
      assert.deepEqual(shot.canvas, [viewport.width, viewport.height]);
      assert(Math.abs(shot.travel - (progress ?? 0) * (m.cliffLift.stops.beach.height - m.cliffLift.stops.top.height)) < 1e-4);
      assert(Math.hypot(...shot.eye.map((v, i) => v - view.eye[i])) < 0.003 && Math.abs(shot.fov - view.fov) < 0.01, "Camera drift");
      const png = await page.screenshot({ path: path.join(out, name + ".png") });
      report.shots[name].fileSha256 = sha(png);
      if (name === "top") top = png;
      else if (top && name !== "approach") report.topComparisons[name] = compare(top, png);
    }
    await Promise.all(reads);
    assert.equal(report.sources["manifest.json"], sha(Buffer.from(raw)));
    assert(files.every((k) => report.sources[k]));
    assert.deepEqual(report.errors, []);
    console.log(report.topComparisons);
  } finally {
    fs.writeFileSync(path.join(out, "measurements.json"), JSON.stringify(report, null, 2) + "\n");
    await browser.close();
  }
}
capture(process.argv[2]).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
