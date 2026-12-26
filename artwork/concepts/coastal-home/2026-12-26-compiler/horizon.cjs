const { chromium } = require("playwright");
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const folder = path.resolve(".jekyll-cache/visual-qa/compiler");
fs.mkdirSync(folder, { recursive: true });
const base = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080";
const { pinArrivalAvatar } = require(path.resolve("bin/coastal_probe_avatar.cjs"));
async function run(flag) {
  const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 730 }, timezoneId: "America/Los_Angeles", reducedMotion: "reduce" });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setBlockedURLs", {
      urls: ["*://*:35729/livereload.js*", "*://www.google-analytics.com/*", "*://www.googletagmanager.com/*", "*://plausible.io/*"],
    });
    await page.clock.setFixedTime(new Date("2026-12-06T15:42:00-08:00"));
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
    if (flag === "midpoint" || flag === "shadow-off")
      await page.route("**/home-scene/haze.mjs*", async (route) => {
        const response = await route.fetch(),
          old = await response.text();
        const body =
          flag === "midpoint"
            ? old.replace(/float jitter = fract\([^;]+;/, "float jitter = 0.5;")
            : old.replace("float visible = hazeShadow(p);", "float visible = 1.0;");
        assert.notEqual(body, old);
        await route.fulfill({ response, body });
      });
    await page.goto(base + "/?scene-lab=1&sound=0&" + flag, { waitUntil: "load" });
    const host = page.locator("[data-home-desk-scene]");
    await page.locator('[data-home-desk-mode="3d"]').click();
    await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 95000 });
    await host.scrollIntoViewIfNeeded();
    await page.locator("[data-world-fullscreen]").click();
    await page.waitForFunction(() => Boolean(document.querySelector("[data-home-desk-scene]").getSceneEvidence().fullscreen));
    const canvas = host.locator("canvas.home-desk-corner-canvas");
    const views = [
      { target: [-0.35, 2.95, -4.5], yaw: 0.073, pitch: 0.15, radius: 8.3, fov: 56 },
      { target: [0.3, 3.65, -4.5], yaw: 0, pitch: 0.08, radius: 9.9, fov: 47 },
    ];
    for (const [index, view] of views.entries()) {
      await host.evaluate((e, v) => e.setLabCamera(v), view);
      await page.waitForTimeout(1200);
      const profile = await host.evaluate((e) => {
        const s = e.getSceneEvidence(),
          gl = e.querySelector("canvas").getContext("webgl2"),
          g = gl.getExtension("WEBGL_debug_renderer_info");
        return {
          view: s.currentRoom,
          camera: s.camera,
          gl: g && gl.getParameter(g.UNMASKED_RENDERER_WEBGL),
          draws: s.drawCalls,
          frames: s.frames,
          width: s.canvasWidth,
          height: s.canvasHeight,
          cache: s.loading.lightCache?.state,
          quality: s.quality,
          haze: s.simulation.haze ?? s.finish?.haze,
        };
      });
      const name = "window-" + flag.replaceAll("=", "-") + "-" + index;
      console.log(name, profile.view, profile.width, profile.height, profile.draws, profile.cache, errors.length);
      fs.writeFileSync(path.join(folder, name + ".json"), JSON.stringify({ view, profile, errors }, null, 2));
      await canvas.screenshot({ path: path.join(folder, name + ".png") });
      assert.deepEqual(errors, []);
      assert.ok(profile.draws > 0);
    }
  } finally {
    await browser.close();
  }
}
(async () => {
  for (const arg of process.argv.slice(2)) await run(arg);
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
