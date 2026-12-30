// Visit both gym stations in the public view at the same late-afternoon hour.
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
    const [light, date] = ["last-light", "2026-12-25T16:43:00-08:00"];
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
      if (/\/(gym-equipment|controller|gym-cardio)\.mjs$/.test(url.pathname))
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
    const sample = async (name) => {
      await page.waitForTimeout(300);
      const obj = await host.evaluate((e) => {
        const { walk: w, camera, simulation } = e.getSceneEvidence();
        return {
          active: w.active,
          ready: w.ready,
          provisional: w.provisional,
          position: w.position,
          eye: camera,
          yaw: w.yaw,
          caption: document.querySelector("[data-world-status]").textContent.trim(),
          boarded: simulation.cliffLift?.boarded,
        };
      });
      console.log(name, JSON.stringify(obj));
      results.push({ name, ...obj });
      await page.screenshot({ path: path.join(out, name + ".png") });
      return obj;
    };
    await page.locator('[data-home-desk-mode="3d"]').click();
    await host.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 120000 });
    await page.locator("[data-world-fullscreen]").first().click();
    await page.locator("[data-world-places] summary").first().click();
    await page.locator('[data-world-destination="gym"]').first().click();
    await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]").getSceneEvidence().walk.destination === "gym", null, {
      timeout: 45000,
    });
    const canvas = host.locator("canvas.home-desk-corner-canvas");
    const menu = page.locator("[data-world-places]");
    const wait = () => page.waitForFunction(() => !document.querySelector("[data-home-desk-scene]").getSceneEvidence().traveling);
    const capture = async (id) => {
      await wait();
      await page.waitForTimeout(1200);
      const data = await host.evaluate((e) => {
        const s = e.getSceneEvidence();
        return {
          camera: s.camera,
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
    const rect = await canvas.boundingBox();
    const x = rect.x + rect.width * 0.5,
      y = rect.y + rect.height * 0.41;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + rect.width * 0.24, y + rect.height * 0.08, { steps: 13 });
    await page.mouse.up();
    await capture("orbit");
    await page.mouse.wheel(0, -405);
    await capture("near");
    fs.writeFileSync(path.join(out, "gym.json"), JSON.stringify({ light, results, errors, sources }, null, 2));
    assert.deepEqual(errors, []);
    assert.equal(sources["gym-equipment.mjs"].version, process.env.ORIGINAL ? "?v=hangers-20261229" : "?v=seat-20261230");
    assert.notDeepEqual(results[2].camera, results[3].camera);
    assert.ok(results[4].fov < results[3].fov);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
