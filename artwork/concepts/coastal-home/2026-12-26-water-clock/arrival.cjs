const { chromium } = require("playwright");
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const folder = path.resolve(".jekyll-cache/visual-qa/water-clock");
const base = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080";
const { pinArrivalAvatar } = require(path.resolve("bin/coastal_probe_avatar.cjs"));
fs.mkdirSync(folder, { recursive: true });
const body = require("node:child_process").execFileSync("git", ["show", "ad2799a10:assets/js/home-scene/heightfield-water.mjs"], {
  encoding: "utf8",
});
async function run(flag) {
  const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 730 }, timezoneId: "America/Los_Angeles", reducedMotion: "reduce" });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setBlockedURLs", {
      urls: ["*://*:35729/livereload.js*", "*://www.google-analytics.com/*", "*://www.googletagmanager.com/*", "*://plausible.io/*"],
    });
    await page.clock.setFixedTime(new Date("2026-10-02T20:10:00-07:00"));
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (e) => {
      if (e.type() === "error" && /shader|webgl|uncaught/.test(e.text().toLowerCase())) errors.push(e.text().slice(0, 140));
    });
    await page.addInitScript(() => localStorage.setItem("coastal-home-visited", "1"));
    await page.route("**/home-scene/routine.mjs*", async (r) => {
      const res = await r.fetch();
      await r.fulfill({ response: res, body: pinArrivalAvatar(await res.text(), "lizard") });
    });
    if (flag === "original")
      await page.route("**/home-scene/heightfield-water.mjs*", async (r) => {
        const res = await r.fetch();
        await r.fulfill({ response: res, body });
      });
    await page.goto(base + "/?scene-lab=1&sound=0&" + flag, { waitUntil: "load" });
    const host = page.locator("[data-home-desk-scene]");
    await page.locator('[data-home-desk-mode="3d"]').click();
    await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 95000 });
    await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]").getSceneEvidence()?.simulation?.onsen?.obstacle, null, {
      timeout: 20000,
    });
    const canvas = host.locator("canvas.home-desk-corner-canvas");
    await host.evaluate((e) => {
      const pool = e.getSceneEvidence().simulation.onsen;
      e.setLabCamera({ target: [pool.center[0], pool.surfaceY + 0.1, pool.center[1]], yaw: 2.56, pitch: 0.62, radius: 2.38, fov: 54 });
    });
    await page.waitForTimeout(1450);
    const state = await host.evaluate((e) => {
      const s = e.getSceneEvidence();
      return {
        camera: s.camera,
        room: s.currentRoom,
        seconds: s.animationSeconds,
        obstacle: s.simulation.onsen.obstacle,
        actorCount: s.actorCount,
        cache: s.loading.lightCache?.state,
      };
    });
    console.log(flag, state.room, state.seconds, state.cache, errors.length);
    assert.equal(state.room, "onsen");
    assert.equal(state.seconds, 0);
    assert.equal(state.actorCount, 1);
    assert.equal(state.cache, "restored");
    await canvas.screenshot({ path: path.join(folder, "front-" + flag + ".png") });
    assert.deepEqual(errors, []);
    return state;
  } finally {
    await browser.close();
  }
}
(async () => {
  const a = await run("original"),
    b = await run("current");
  assert.deepEqual(a, b);
  const { PNG } = require("pngjs");
  const images = ["original", "current"].map((n) => PNG.sync.read(fs.readFileSync(path.join(folder, "front-" + n + ".png"))));
  console.log(images[0].width, images[0].height);
  assert.ok(images[0].data.equals(images[1].data), "Arrival pixels differ");
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
