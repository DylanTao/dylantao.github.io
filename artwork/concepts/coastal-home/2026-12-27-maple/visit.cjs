const { chromium } = require("playwright"),
  path = require("node:path"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const dir = process.env.OUT || ".jekyll-cache/visual-qa/maple";
fs.mkdirSync(dir, { recursive: true });
const prefix = process.argv[2] || "scene",
  width = Number(process.argv[3] || 390),
  touch = width < 600;
const bath = process.argv[4] === "onsen";
const destination = bath ? "onsen" : "tea-garden";
const shot = (id, ext = "png") => path.join(dir, prefix + "-" + width + "-" + id + "." + ext);
(async () => {
  const b = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu-rasterization"] });
  try {
    const p = await b.newPage({
      viewport: { width, height: touch ? 844 : 900 },
      isMobile: touch,
      hasTouch: touch,
      deviceScaleFactor: 1,
      reducedMotion: "reduce",
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (/shader error|VALIDATE_STATUS|error: 0:|failed to compile|invalid operation/i.test(m.text())) errors.push(m.text().slice(0, 176));
    });
    await p.clock.setFixedTime(new Date(bath ? "2026-06-21T15:00:00-07:00" : "2026-12-11T19:15:00-08:00"));
    await p.addInitScript(() => localStorage.setItem("coastal-home-visited", "1"));
    await p.route(/\/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
    if (process.env.PACK) await p.route(/room-kitchen.glb/, (r) => r.fulfill({ path: process.env.PACK, contentType: "model/gltf-binary" }));
    const scene = p.locator("[data-home-desk-scene]"),
      wait = (ms) => p.waitForTimeout(ms);
    const tap = async (selector) => p.locator(selector).first()[touch ? "tap" : "click"]({ timeout: 15000 });
    await p.goto("http://127.0.0.1:8080/?sound=0&quality=standard", { waitUntil: "domcontentloaded" });
    await tap('[data-home-desk-mode="3d"]');
    await scene.scrollIntoViewIfNeeded();
    await p.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 140000 });
    await wait(1000);
    await scene.scrollIntoViewIfNeeded();
    console.log("ready");
    await tap("[data-world-fullscreen]");
    await wait(900);
    await tap("[data-world-places] >summary");
    await tap(`[data-world-destination="${destination}"]`);
    await p.waitForFunction((room) => document.querySelector("[data-home-desk-scene]")?.dataset.room === room, bath ? "onsen" : "kitchen", {
      timeout: 50000,
    });
    await wait(3400);
    await p.screenshot({ path: shot("landing") });
    const e = await scene.evaluate((el) => el.getSceneEvidence?.());
    console.log("landing", e?.currentRoom, e?.camera, e?.cameraFov);
    await tap("[data-world-walk]");
    await p.waitForFunction(() => document.querySelector("[data-home-artifact-stage]").classList.contains("is-world-walking"), null, {
      timeout: 89000,
    });
    await wait(2450);
    await p.screenshot({ path: shot("walk") });
    const walk = await scene.evaluate((el) => el.getSceneEvidence?.()?.walk);
    console.log("walk", walk?.position, walk?.active);
    assert.equal(walk?.active, true);
    assert.equal(walk.destination, destination);
    if (bath) {
      await p.keyboard.down("w");
      await wait(480);
      await p.keyboard.up("w");
      await wait(250);
      const after = await scene.evaluate((el) => el.getSceneEvidence().walk);
      const distance = Math.hypot(...after.position.map((v, i) => v - walk.position[i]));
      console.log("after", after.position, distance);
      await p.screenshot({ path: shot("step") });
    }
    assert.deepEqual(errors, []);
  } catch (e) {
    await b
      .contexts()[0]
      .pages()[0]
      .screenshot({ path: shot("failure") });
    throw e;
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
