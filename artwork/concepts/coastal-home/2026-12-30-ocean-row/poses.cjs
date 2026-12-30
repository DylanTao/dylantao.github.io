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
      viewport: {
        width: Number(process.env.WIDTH || 1050),
        height: Number(process.env.HEIGHT || 680),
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
        body: pinArrivalAvatar(await response.text(), process.env.FIGURE || "lizard"),
      });
    });
    function source(name) {
      const file = "assets/js/home-scene/" + name + ".mjs";
      const ref = process.env.OLD ? "bff2e80cc3" : process.env.SHORT_SLIDE ? "24e14aefb9" : null;
      if (ref) return require("node:child_process").execFileSync("git", ["show", ref + ":" + file], { encoding: "utf8" });
      return fs.readFileSync(process.env.RIG_DIR ? path.join(process.env.RIG_DIR, name + ".mjs") : file, "utf8");
    }
    await page.route(/\/lift-rig\.mjs(\?|$)/, (r) => r.fulfill({ body: source("lift-rig"), contentType: "text/javascript" }));
    await page.route(/\/gym-cardio\.mjs(\?|$)/, (r) => {
      const body = source("gym-cardio");
      const find = body.match(/drive = stroke < [^;]+;/);
      if (!find) throw Error("missing stroke");
      return r.fulfill({
        contentType: "text/javascript",
        body: body.replace(find[0], "drive = window.testDrive || 0;"),
      });
    });
    await page.clock.setFixedTime(new Date(date));
    await page.goto("http://127.0.0.1:8080/?scene-lab=1&look=realistic&sound=0&quality=standard", { waitUntil: "domcontentloaded" });
    const host = page.locator("[data-home-desk-scene]");
    await page.locator('[data-home-desk-mode="3d"]').click();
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
    const hips = await host.evaluate((e) => {
      const body = e.labScene.scene.getObjectByName("active-Sirui");
      const hip = body.getObjectByName("Hips");
      return hip.getWorldPosition(hip.position.clone()).toArray();
    });
    console.log("hips", hips);
    const target = [hips[0], hips[1] + 0.11, hips[2] - 0.13];
    // Sample the 2.5 s cycle every 0.2 s and include the exact finish and return.
    const cycle = [0, 0.2, 0.4, 0.6, 0.8, 0.95, 1, 1.2, 1.4, 1.6, 1.8, 2, 2.2, 2.4, 2.5].map((time, index) => {
      const u = time <= 0.95 ? time / 0.95 : (2.5 - time) / 1.55;
      return ["frame-" + String(index).padStart(2, "0"), 1.57, 0.12, u * u * (3 - 2 * u)];
    });
    if (process.env.STROKE) target[2] += 0.17;
    for (const [name, yaw, pitch, drive] of process.env.STROKE
      ? cycle
      : [
          ["side", 1.57, 0.12, 0],
          ["front", 2.57, 0.38, 0],
          ["other", -1.4, 0.2, 0],
          ["half", 2.1, 0.18, 0.5],
          ["finish", 1.6, 0.07, 1],
        ]) {
      await host.evaluate(
        (e, { target, yaw, pitch, drive }) => {
          window.testDrive = drive;
          e.setLabCamera({ target, yaw, pitch, radius: 1.18, fov: 37 });
        },
        { target, yaw, pitch, drive }
      );
      await capture(name);
      if (name === "front" || name === "finish") {
        const hand = await host.evaluate((e) => {
          const handle = e.labScene.scene.getObjectByName("gym_cardio_rower_handle");
          return handle.getWorldPosition(handle.position.clone()).toArray();
        });
        await host.evaluate((e, v) => {
          e.setLabCamera({
            target: v,
            yaw: 2.61,
            pitch: 0.29,
            radius: 0.64,
            fov: 38,
          });
        }, hand);
        await capture(name + "-grip");
      }
    }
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
