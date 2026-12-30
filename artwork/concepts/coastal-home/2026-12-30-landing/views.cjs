// Use the normal local coast startup and optional comparison overrides. Use a new
// browser context for each light and save the first view before any controls.
const { chromium } = require("playwright");
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict"),
  crypto = require("node:crypto");
const out = path.resolve(process.argv[2]);
fs.mkdirSync(out);
const views = [
  ["landing", -13.51, -11.02, Math.PI, -0.88, -6.45],
  ["arch", -10.27, -12.97, -Math.PI / 2, 0.09, -7],
  ["steps", -13.51, -10.86, Math.PI, -0.46, -6.45],
  ["exit", -13.51, -12.7, Math.PI / 2, -0.55, -6.45],
  ["reverse", -13.51, -12.96, -Math.PI / 2, -0.56, -6.45],
  ["gate", -13.52, -12.62, 0, -0.4, -6.45],
  ["tread", -12.62, -12.96, Math.PI / 2, -0.86, -6.55],
  ["in", -10.16, -12.96, -Math.PI / 2, -0.37, -7],
  ["sea", -10, -15.7, -0.88, -0.21, -7],
  ["from", -10.2, -10.9, -2.11, -0.3, -7],
  ["shore", -12.1, -12.96, -1.57, -0.52, -6.65],
  ["lip", -11.15, -12.96, -1.57, -0.85, -6.85],
].filter(([name]) => !process.env.VIEWS || process.env.VIEWS.split(",").includes(name));
(async () => {
  const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  const results = [];
  try {
    const [light, date] = process.env.NIGHT
      ? ["night", "2026-12-25T20:00:00-08:00"]
      : process.env.PM
        ? ["afternoon", "2026-12-25T16:15:00-08:00"]
        : ["noon", "2026-04-02T12:53:00-07:00"];
    const page = await browser.newPage({
      viewport: { width: Number(process.env.WIDTH || 1024), height: Number(process.env.HEIGHT || 640) },
      deviceScaleFactor: 1,
      reducedMotion: "reduce",
      timezoneId: "America/Los_Angeles",
    });
    const errors = [],
      sources = {};
    page.on("pageerror", (e) => {
      console.error("exception", e.message);
      errors.push(e.message);
    });
    page.on("console", (m) => {
      if (m.type() === "error") console.error(m.text().slice(-620));
    });
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 180));
    });
    page.on("response", async (r) => {
      const url = new URL(r.url());
      if (/\/(controller|environment|wildlife|realism|north-cap)\.mjs$/.test(url.pathname))
        sources[path.basename(url.pathname)] = {
          version: url.search,
          sha256: crypto
            .createHash("sha256")
            .update(await r.body())
            .digest("hex"),
        };
    });
    await page.route(/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "application/javascript" }));
    if (process.env.MATERIAL)
      await page.route(/\/realism\.mjs(?:\?|$)/, (route) =>
        route.fulfill({ contentType: "text/javascript", body: fs.readFileSync(process.env.MATERIAL, "utf8") })
      );
    if (process.env.ROCK)
      await page.route(/\/north-cap\.mjs(?:\?|$)/, (route) =>
        route.fulfill({ contentType: "text/javascript", body: fs.readFileSync(process.env.ROCK, "utf8") })
      );
    await page.clock.setFixedTime(new Date(date));
    await page.goto("http://127.0.0.1:8080/?scene-lab=1&look=realistic&sound=0&quality=standard", { waitUntil: "domcontentloaded" });
    const host = page.locator("[data-home-desk-scene]");
    await page.locator('[data-home-desk-mode="3d"]').click();
    await host.scrollIntoViewIfNeeded();
    console.log("loading", light);
    await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 110000 });
    await page.locator("[data-world-fullscreen]").first().click();
    await page
      .locator('[data-world-room="outside"]')
      .first()
      .evaluate((el) => el.click());
    await page.waitForFunction(
      () => {
        const e = document.querySelector("[data-home-desk-scene]");
        e.labScene.requestFrame();
        const a = e.getSceneEvidence();
        return a.fullscreen && a.currentRoom === "outside" && a.simulation.lightField?.ready && !a.traveling;
      },
      null,
      { timeout: 50000 }
    );
    const frame = async (n) => {
      const start = await host.evaluate((e) => e.getSceneEvidence().frames);
      await page.waitForFunction(
        (f) => {
          const e = document.querySelector("[data-home-desk-scene]");
          e.labScene.requestFrame();
          return e.getSceneEvidence().frames >= f;
        },
        start + n,
        { timeout: 40000 }
      );
    };

    await page.waitForFunction(
      () => {
        const e = document.querySelector("[data-home-desk-scene]"),
          state = e.getSceneEvidence();
        e.labScene.requestFrame();
        return state.currentRoom === "outside" && !state.traveling && state.ecology?.wildlife?.modelsReady;
      },
      null,
      { timeout: 60000 }
    );
    await frame(6);
    const switchWalk = page.locator("[data-world-walk]").first();
    const check = () =>
      host.evaluate((e) => {
        const w = e.getSceneEvidence().walk;
        return [w?.active, w?.ready, w?.placed, w?.position];
      });
    console.log("entry", await check());
    const snapshot = async () =>
      console.log(
        "transport",
        await check(),
        await switchWalk.evaluate((el) => [
          el.outerHTML.slice(0, 225),
          el.closest("[data-home-artifact-stage]").querySelector("[data-world-status]").textContent,
        ])
      );
    await snapshot();
    if ((await switchWalk.getAttribute("aria-pressed")) !== "true" && (await switchWalk.getAttribute("aria-busy")) !== "true") {
      await switchWalk.click();
      await snapshot();
    }
    await page
      .waitForFunction(
        () => {
          const e = document.querySelector("[data-home-desk-scene]");
          e.labScene.requestFrame();
          const w = e.getSceneEvidence()?.walk;
          return w?.ready && w.active && w.placed && !w.provisional;
        },
        null,
        { timeout: 65000 }
      )
      .catch(async (err) => {
        await snapshot();
        await page.screenshot({ path: path.join(out, "failure.png") });
        throw err;
      });
    console.log("start", await check());
    await host.evaluate((e) => {
      e.labScene.setTemporalEnabled(false);
      e.labScene.stepResolution(1);
      e.labScene.captureSurfTime(5);
    });

    for (const [name, x, z, yaw, pitch, y] of views) {
      const placed = await host.evaluate((e, pose) => e.setLabWalk(pose), { position: [x, y, z], yaw, pitch });
      if (!placed) {
        console.log("blocked", name);
        continue;
      }
      await frame(12);
      const stats = await host.evaluate((e) => {
        const a = e.getSceneEvidence();
        return { position: a.walk.position, eye: a.camera, room: a.walk.room, full: a.fullscreen };
      });
      console.log(name, JSON.stringify(stats));
      await frame(4);
      await page.screenshot({ path: path.join(out, name + ".png") });
      results.push({ name, stats });
    }
    fs.writeFileSync(path.join(out, "views.json"), JSON.stringify({ light, results, errors, sources }, null, 2));

    assert.equal(results.length, views.length);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
