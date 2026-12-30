// Measure the public Walk camera at the gym, including the first visible zoom.
const { chromium } = require("playwright");
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict"),
  crypto = require("node:crypto");
const out = path.resolve(process.argv[2]);
fs.mkdirSync(out);
(async () => {
  const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  const results = [];
  try {
    const date = "2026-12-25T15:44:00-08:00";
    const page = await browser.newPage({
      viewport: { width: Number(process.env.WIDTH || 390), height: Number(process.env.HEIGHT || 844) },
      deviceScaleFactor: 1,
      hasTouch: true,
      isMobile: true,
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
      if (m.type() === "error") errors.push(m.text().slice(0, 180));
    });
    page.on("response", async (r) => {
      const url = new URL(r.url());
      if (/\/(walk-controls|controller|walk-entry)\.mjs$/.test(url.pathname))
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
    await page.goto("http://127.0.0.1:8080/?look=realistic&sound=0&quality=standard", { waitUntil: "domcontentloaded" });
    const host = page.locator("[data-home-desk-scene]");
    await page.locator('[data-home-desk-mode="3d"]').click();
    await host.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 120000 });
    await page.locator("[data-world-fullscreen]").first().tap();
    await page.locator("[data-world-places] summary").first().tap();
    await page.locator('[data-world-destination="gym"]').first().tap();
    await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]").getSceneEvidence().walk.destination === "gym", null, {
      timeout: 45000,
    });
    const button = page.locator("[data-world-walk]").first();

    if ((await button.getAttribute("aria-pressed")) !== "true") await button.tap();
    await page.waitForFunction(
      () => {
        const w = document.querySelector("[data-home-desk-scene]").getSceneEvidence().walk;
        return w.active && w.ready && w.placed && !w.provisional;
      },
      null,
      { timeout: 75000 }
    );
    const session = await page.context().newCDPSession(page);
    const save = async (name) => {
      await page.waitForTimeout(650);
      const result = await host.evaluate((e) => {
        const s = e.getSceneEvidence(),
          w = s.walk;
        return {
          fov: s.cameraFov,
          lens: w.fov,
          camera: s.camera,
          yaw: w.yaw,
          feet: w.position,
          room: w.destination,
          active: w.active,
          aim: w.tapWalk,
        };
      });
      console.log(name, JSON.stringify(result));
      results.push({ name, ...result });
      await page.screenshot({ path: path.join(out, name + ".png") });
      return result;
    };
    const canvas = host.locator("canvas.home-desk-corner-canvas");
    const box = await canvas.boundingBox();
    const x = box.x + box.width / 2,
      y = box.y + box.height * 0.39;
    await save("start");
    const contact = (type, dx) =>
      session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: dx
          ? [
              { x: x - dx, y, id: 0 },
              { x: x + dx, y, id: 1 },
            ]
          : [],
      });
    await contact("touchStart", 50);
    for (const delta of [52, 55, 57, 60]) await contact("touchMove", delta);
    await contact("touchEnd", 0);
    await save("pinch");
    await page.keyboard.press("Home");
    await save("reset");
    await page.keyboard.press("=");
    await save("key");
    await page.mouse.move(x, y);
    await page.mouse.wheel(0, -100);
    await save("wheel");
    fs.writeFileSync(path.join(out, "zoom.json"), JSON.stringify({ box, results, errors, sources }, null, 2));
    assert.deepEqual(errors, []);
    const [start, pinch, reset, key, wheel] = results;
    for (const frame of results) {
      assert.equal(frame.room, "gym");
      assert.equal(frame.active, true);
      assert.deepEqual(frame.feet, start.feet);
      assert.ok(!frame.aim);
    }
    assert.deepEqual(start.camera, pinch.camera);
    assert.equal(start.fov, reset.fov);
    assert.ok(pinch.fov < start.fov && wheel.fov < key.fov && key.fov < reset.fov);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
