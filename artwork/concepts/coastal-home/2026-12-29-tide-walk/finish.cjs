// Normal local coast startup, with unmodified served modules. Use a new
// browser context for each light. Run this file from the repository root.
const { chromium } = require("playwright");
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict"),
  crypto = require("node:crypto");
const out = path.resolve(process.argv[2]);
fs.mkdirSync(out);
const views = [
  ["landing", -13.51, -10.86, Math.PI, -0.15],
  ["turn", -13.51, -12.96, Math.PI / 2, -0.2],
  ["choice", -9.5, -13.3, -2.65, -0.35],
  ["close", -10.27, -14.7, -1.95, -0.54],
  ["west", -11.8, -16.4, 0, -0.85],
  ["home", -11, -16, -0.26, -0.05],
  ["beach", -9.5, -13.3, 1.29, -0.18],
  ["shore", -5, -12, 1.22, -0.18],
  ["approach", 0, -10, 1.44, -0.2],
  ["stone", 5, -9, 1.61, -0.34],
  ["east", 8.7, -9.95, 0, -0.8],
  ["wade", 8.7, -8.534, 0, -1.4],
  ["back", 5, -9, -1.87, -0.1],
];
(async () => {
  const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  const results = [];
  try {
    const [light, date] = process.env.PM ? ["afternoon", "2026-12-25T16:15:00-08:00"] : ["noon", "2026-04-02T12:53:00-07:00"];
    const page = await browser.newPage({
      viewport: { width: 1024, height: 640 },
      deviceScaleFactor: 1,
      reducedMotion: "reduce",
      timezoneId: "America/Los_Angeles",
    });
    const errors = [],
      sources = {};
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 180));
    });
    page.on("response", async (r) => {
      const url = new URL(r.url());
      if (/\/(north-cap|controller|coastal-surf-material)\.mjs$/.test(url.pathname))
        sources[path.basename(url.pathname)] = {
          version: url.search,
          sha256: crypto
            .createHash("sha256")
            .update(await r.body())
            .digest("hex"),
        };
    });
    await page.route(/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "application/javascript" }));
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

    await frame(4);
    const switchWalk = page.locator("[data-world-walk]").first();
    const check = () =>
      host.evaluate((e) => {
        const w = e.getSceneEvidence().walk;
        return [w?.active, w?.ready, w?.placed, w?.position];
      });
    console.log("entry", await check());
    if ((await switchWalk.getAttribute("aria-pressed")) !== "true") await switchWalk.click();
    await page.waitForFunction(
      () => {
        const e = document.querySelector("[data-home-desk-scene]");
        e.labScene.requestFrame();
        const w = e.getSceneEvidence()?.walk;
        return w?.ready && w.active && w.placed && !w.provisional;
      },
      null,
      { timeout: 100000 }
    );
    console.log("start", await check());
    await host.evaluate((e) => {
      e.labScene.setTemporalEnabled(false);
      e.labScene.stepResolution(1);
      e.labScene.captureSurfTime(5);
    });
    for (const [width, height] of [
      [1024, 640],
      ...(process.env.ALL
        ? [
            [1440, 1000],
            [1280, 800],
            [768, 1024],
            [390, 1000],
          ]
        : []),
    ]) {
      if (width !== 1024) {
        await page.setViewportSize({ width, height });
        await frame(8);
      }
      for (const [id, x, z, yaw, pitch] of views) {
        if (width !== 1024 && !["west", "east"].includes(id)) continue;
        const name = width === 1024 ? id : id + "-" + width;
        const placed = await host.evaluate((e, pose) => e.setLabWalk(pose), { position: [x, x < -13 ? -6.45 : -7, z], yaw, pitch });
        assert.ok(placed, name + " could not stand");
        await frame(10);
        const stats = await host.evaluate((e) => {
          const a = e.getSceneEvidence();
          return { position: a.walk.position, eye: a.camera, room: a.walk.room, wet: a.walk.wet, full: a.fullscreen, frames: a.frames };
        });
        console.log(name, JSON.stringify(stats));
        await page.screenshot({ path: path.join(out, name + ".png") });
        assert.equal(stats.room, "outside");
        assert.ok(stats.full);
        assert.ok(Math.abs(stats.eye[1] - stats.position[1] - 1.6) < 0.01);
        results.push({ name, stats });
      }
    }
    fs.writeFileSync(path.join(out, "walk.json"), JSON.stringify({ light, results, errors, sources }, null, 2));
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
