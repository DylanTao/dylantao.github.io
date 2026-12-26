const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const output = path.resolve(".jekyll-cache/visual-qa/gate-cost");
const base = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080";
const file = process.argv[2] || "still-desktop";
const still = file.startsWith("still");
const read = (name) => fs.readFileSync("assets/js/home-scene/" + name, "utf8").replaceAll("\r\n", "\n");
const pin = JSON.parse(fs.readFileSync(path.join("artwork/concepts/coastal-home", "2026-12-24-room-views/steps-warm.json")))[0];
const controller = read("controller.mjs");
assert(controller.includes(pin.find));
let source = controller.replace(pin.find, pin.replace);

const inject = (key, code) => {
  assert(source.includes(key), key);
  source = source.replace(key, () => code);
};
inject(
  'printLook.look === "realistic" && (currentRoom === "outside" || walkPose?.arrivalHall)',
  'window.doCull && printLook.look === "realistic" && (currentRoom === "outside" || walkPose?.arrivalHall)'
);
inject("quality?.reduceSubmissions", "window.useExtra ?? quality?.reduceSubmissions");
inject(
  "const cameraPose = camera.matrixWorld.elements;",
  `
if(window.takeGate) {
 const canvas=renderer.domElement;
 window.takeGate({image:canvas.toDataURL('image/png').split(',')[1],calls:renderer.info.render.calls,triangles:renderer.info.render.triangles, stats:entranceCull.evidence(), position:camera.position.toArray(), dir:camera.quaternion.toArray(), shadow:shadowCache?.evidence(),room:currentRoom, pixels:[canvas.width,canvas.height]});
 window.takeGate=null;
}
const cameraPose = camera.matrixWorld.elements;`
);
inject(
  "frameTimings.push({ interval: delta * 1000, submit });",
  `
frameTimings.push({ interval: delta * 1000, submit });
if(window.gateSample) window.gateSample({now,interval:delta*1000,submit,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,stats:entranceCull.evidence(),pixels:[renderer.domElement.width,renderer.domElement.height],programPending, tier:quality?.tier});`
);
async function run() {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu-rasterization"] });
  try {
    const page = await browser.newPage({
      viewport: file.includes("phone") ? { width: 390, height: 1000 } : { width: 1440, height: 900 },
      deviceScaleFactor: 1,
    });
    if (still) await page.emulateMedia({ reducedMotion: "reduce" });
    const errors = [];
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.clock.setFixedTime(new Date("2026-10-23T13:00:00-07:00"));
    await page.addInitScript(() => localStorage.setItem("coastal-home-visited", "1"));
    await page.route(/\/livereload\.js/, (route) => route.fulfill({ body: "", contentType: "text/javascript" }));
    await page.route(/\/assets\/js\/home-scene\/.*\.mjs/, (route) => {
      const url = new URL(route.request().url()),
        name = url.pathname.split("home-scene/")[1];
      if (url.origin !== base || !fs.existsSync("assets/js/home-scene/" + name)) return route.continue();
      return route.fulfill({ body: name === "controller.mjs" ? source : read(name), contentType: "text/javascript" });
    });
    await page.goto(base + "/?scene-lab=1&sound=0&look=realistic&quality=auto", { waitUntil: "domcontentloaded" });
    const start = Date.now();
    await page.locator('[data-home-desk-mode="3d"]').click();
    const scene = page.locator("[data-home-desk-scene]");
    await scene.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 240000 });
    const ready = Date.now() - start;
    console.log("ready", ready);
    await scene.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1500);

    const gpu = await scene.evaluate((e) => {
      const gl = e.querySelector("canvas").getContext("webgl2");
      return gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
    });
    console.log(gpu);
    {
      await page.locator("[data-world-fullscreen]").first().click();
      const ui = page.locator("[data-home-world-controls]");
      await ui.locator("[data-world-places]").evaluate((e) => (e.open = true));
      await ui.locator('[data-world-destination="entrance"]').first().click();
      await ui.locator("[data-world-places]").evaluate((e) => (e.open = false));

      await page.locator("[data-world-walk]").first().click();
      await page.waitForFunction(() => document.querySelector("[data-home-artifact-stage]")?.classList.contains("is-world-walking"), null, {
        timeout: 60000,
      });
    }
    const set = async (position, yaw, pitch) => {
      assert(await scene.evaluate((e, p) => e.setLabWalk(p), { position, yaw, pitch }));
      await page.waitForTimeout(350);
    };
    await scene.evaluate((e) => e.labScene.stepResolution(1));
    const arrival = JSON.parse(fs.readFileSync("assets/models/home/manifest.json")).walk;
    const poses = [
      ["gate", arrival.places.entrance.position, -2.830594372984252, -0.073496067],
      ["garden", [0.19, 8.3, 31.59], -Math.PI, -0.073496067],
      ["steps", arrival.mainEntryRoute[6], -Math.PI, -0.45],
      ["west", arrival.mainEntryRoute[7], -2.48, -0.36],
      ["east", arrival.mainEntryRoute[11], -3.9, -0.51],
      ["side", arrival.mainEntryRoute[16], -2.85, -0.73],
      ["below", arrival.mainEntryRoute[30], -Math.PI, -0.4],
      ["back", arrival.places.entrance.position, 0, 0],
    ];
    const data = [];
    await page.waitForTimeout(3000);
    const readyInfo = await scene.evaluate((e) => e.getSceneEvidence().loading.streamedDetails);
    console.log("details", readyInfo.ready.length, readyInfo.pending.length);
    if (still) {
      const { PNG } = require("pngjs");
      for (const [place, ...pose] of poses) {
        await set(...pose);
        await scene.evaluate(async (e) => {
          for (let i = 0; i < 6; i++)
            await new Promise((resolve) => {
              window.takeGate = resolve;
              e.labScene.requestFrame();
            });
        });
        const rows = [],
          pictures = [];
        for (const [i, on] of [false, true, true, false].entries()) {
          const result = await scene.evaluate(async (e, on) => {
            window.doCull = on;
            window.useExtra = true;
            const draw = () =>
              new Promise((resolve) => {
                window.takeGate = resolve;
                e.labScene.requestFrame();
              });
            await draw();
            const shot = await draw();
            const ev = e.getSceneEvidence();
            const { width, height, active, captures } = ev.ecology.water.reflection;
            return { ...shot, mirror: { width, height, active, captures }, requested: ev.detail.reflection, foot: ev.walk.position };
          }, on);
          const bytes = Buffer.from(result.image, "base64");
          delete result.image;
          const id = file + "-" + place + "-" + i + ".png";
          fs.writeFileSync(path.join(output, id), bytes);
          const pix = PNG.sync.read(bytes);
          pictures.push(pix);
          if (i) {
            assert.deepEqual(rows[0].dir, result.dir);
            assert.deepEqual(rows[0].position, result.position);
            assert.deepEqual(rows[0].pixels, result.pixels);
          }
          rows.push({ on, id, ...result });
        }
        const deltas = pictures.slice(1).map((other) => {
          let peak = 0,
            count = 0,
            total = 0;
          const a = pictures[0].data,
            b = other.data;
          for (let i = 0; i < a.length; i += 4) {
            const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));
            if (d) count++;
            peak = Math.max(d, peak);
            total += d;
          }
          return { peak, count, total };
        });
        console.log(
          place,
          rows.map((x) => x.calls),
          rows[1].stats.hidden,
          deltas.map((x) => x.peak + "/" + x.count),
          rows[1].mirror.width
        );
        data.push({ place, rows, deltas });
      }
    } else {
      for (const [place, ...pose] of poses.slice(0, 3)) {
        await set(...pose);
        await page.waitForTimeout(2400);
        const trials = await scene.evaluate(async (e, reverse) => {
          const tests = [];
          for (const code of reverse ? "CBAABCABCCBA" : "ABCCBACBAABC") {
            window.doCull = code !== "A";
            window.useExtra = code === "B" ? false : undefined;
            const samples = await new Promise((resolve) => {
              const rows = [];
              window.gateSample = (r) => {
                rows.push(r);
                if (rows.length === 20) {
                  window.gateSample = null;
                  resolve(rows);
                }
              };
              e.labScene.requestFrame();
            });
            const ev = e.getSceneEvidence();
            const { width, height, active, captures } = ev.ecology.water.reflection;
            tests.push({
              code,
              samples,
              foot: ev.walk.position,
              eye: ev.camera,
              mirror: { width, height, active, captures },
              requested: ev.detail.reflection,
            });
          }
          return tests;
        }, file.endsWith("2"));
        console.log(
          place,
          trials.map((t) => t.samples.at(-1).calls),
          trials[0].mirror.width,
          trials.at(-1).mirror.width
        );
        const verify = await scene.evaluate(async (e) => {
          const checks = [];
          for (const enabled of [false, true, true, false]) {
            window.doCull = enabled;
            window.useExtra = true;
            const check = await Promise.race([e.labScene.verifyShadowCache(), new Promise((r) => setTimeout(() => r(null), 4500))]);
            checks.push({ enabled, check });
          }
          return checks;
        });
        console.log("shadow", verify);
        data.push({ place, trials, verify });
      }
    }
    fs.writeFileSync(path.join(output, file + ".json"), JSON.stringify({ gpu, ready, errors, data }, null, 2));
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
