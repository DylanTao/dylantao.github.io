// Freeze the drive fraction and inspect the moving handle, elbows and knees.
const { chromium } = require("playwright");
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict"),
  crypto = require("node:crypto");
const out = path.resolve(process.argv[2]);
fs.mkdirSync(out);
(async () => {
  const browser = await chromium.launch({
    channel: "chromium",
    args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"],
  });
  const results = [];
  try {
    const [light, date] = ["last-light", "2026-12-25T16:43:00-08:00"];
    const page = await browser.newPage({
      ...require("playwright").devices["Pixel 5"],
      viewport: {
        width: Number(process.env.WIDTH || 390),
        height: Number(process.env.HEIGHT || 844),
      },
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
      if (/\/(gym-equipment|lift-rig|controller|gym-cardio)\.mjs$/.test(url.pathname))
        sources[path.basename(url.pathname)] = {
          version: url.search,
          sha256: crypto
            .createHash("sha256")
            .update(await r.body())
            .digest("hex"),
        };
    });
    await page.route(/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "application/javascript" }));
    const { pinArrivalAvatar } = require(path.resolve("bin/coastal_probe_avatar.cjs"));
    await page.route(/\/routine\.mjs(\?|$)/, async (r) => {
      const response = await r.fetch();
      await r.fulfill({
        response,
        body: pinArrivalAvatar(await response.text(), "simpsons"),
      });
    });
    await page.clock.setFixedTime(new Date(date));
    await page.goto("http://127.0.0.1:8080/?scene-lab=1&look=realistic&sound=0&quality=standard", { waitUntil: "domcontentloaded" });
    const host = page.locator("[data-home-desk-scene]");
    await page.locator('[data-home-desk-mode="3d"]').tap();
    await host.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 120000 });
    await page.locator("[data-world-fullscreen]").first().click();
    await page.locator("[data-world-places] summary").first().click();
    await page.locator('[data-world-destination="gym"]').first().click();
    await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]").getSceneEvidence().walk.destination === "gym", null, {
      timeout: 45000,
    });

    const menu = page.locator("[data-world-places]");
    const wait = () => page.waitForFunction(() => !document.querySelector("[data-home-desk-scene]").getSceneEvidence().traveling);
    const capture = async (id) => {
      await wait();
      await page.waitForTimeout(660);
      const data = await host.evaluate((e) => {
        const s = e.getSceneEvidence();
        return {
          camera: s.camera,
          orbit: s.cameraOrbit,
          fov: s.cameraFov,
          status: document.querySelector("[data-world-status]").textContent.trim(),
          cardio: s.gym?.cardio,
          room: s.currentRoom,
          ratio: devicePixelRatio,
        };
      });
      console.log(id, JSON.stringify(data).slice(0, 154));
      await page.screenshot({ path: path.join(out, id + ".png") });
      results.push({ id, ...data });
    };
    await capture("gym");
    for (const id of ["riding", "rowing"]) {
      await menu.locator("summary").click();
      await menu.locator("[data-world-station]").selectOption(id);
      await page.waitForFunction((id) => document.querySelector("[data-home-desk-scene]").getSceneEvidence().gym?.cardio?.active === id, id, {
        timeout: 60000,
      });
      await capture(id);
    }

    for (const [id, width, height] of [
      ["landscape", 844, 390],
      ["tall", 390, 1000],
      ["phone", 390, 844],
    ]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(420);
      await capture(id);
    }
    const [gym, bike, row, wide, tall, again] = results;
    const yaw = Math.atan2(row.camera[0] - 10.19, row.camera[2] - 3.74);
    assert.ok(row.fov > 86 && row.fov < 88 && tall.fov === 96 && wide.fov === 60);
    assert.ok(Math.abs(row.orbit.yaw - yaw) < 0.001, JSON.stringify(row.orbit));
    assert.ok(Math.abs(wide.orbit.yaw + 0.194) < 0.001, JSON.stringify(wide.orbit));
    for (const view of [tall, again]) assert.ok(Math.abs(view.orbit.yaw - yaw) < 0.001, JSON.stringify(view.orbit));
    for (const view of [wide, tall, again]) assert.ok(Math.hypot(...row.camera.map((x, k) => x - view.camera[k])) < 0.005);
    fs.writeFileSync(path.join(out, "gym.json"), JSON.stringify({ light, results, errors, sources }, null, 2));
    assert.deepEqual(errors, []);
    assert.ok(sources["lift-rig.mjs"]);
    assert.equal(results[2].cardio.active, "rowing");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
