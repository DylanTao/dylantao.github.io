// Use the regular local coast startup. Use a new
// browser context for each light and save the first view before any controls.
const { chromium } = require("playwright");
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict"),
  crypto = require("node:crypto");
const out = path.resolve(process.argv[2]);
fs.mkdirSync(out);
const views = [
  ["speaker", -12.0, -9.32, 0, -0.12, 0.001],
  ["water", -12.0, -9.32, Math.PI, -0.12, 0.001],
  ["exit", -12.0, -9.32, Math.PI / 2, -0.12, 0.001],
  ["clear", -11.2, -9.32, Math.PI / 2, -0.12, 0.001],
  ["bar", -9.8, -9.16, -1.37, -0.11, 0.001],
  ["ahead", -9.8, -9.16, Math.PI / 2, -0.11, 0.001],
  ["steps", -8.1, -9.1, Math.PI / 2, -0.11, 0.001],
];
(async () => {
  const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  const results = [];
  try {
    const [light, date] = process.env.NIGHT
      ? ["night", "2026-12-25T20:45:00-08:00"]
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
      if (/\/(glazing|controller|environment|wildlife|realism|north-cap)\.mjs$/.test(url.pathname))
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

    const study = await host.evaluate((e) => {
      const name = "core_speakeasy_window_sidelight__facade_low-iron_glass";
      const pane = e.labScene.scene.getObjectByName(name);
      const picture = e.labScene.scene.getObjectByName("core_speakeasy_panorama__facade_low-iron_glass");
      if (!pane || !picture)
        return {
          names: (() => {
            const a = [];
            e.labScene.scene.traverse((o) => {
              if (o.name.includes("speakeasy") && o.name.includes("glass")) a.push(o.name);
            });
            return a;
          })(),
        };
      const original = e.labScene.scene.getObjectByName("core_speakeasy_loggia_wind_guard__facade_low-iron_glass").material;
      if (pane.material !== picture.material) throw Error("side window missing panorama finish");
      e.glassTrial = { pane, original, picture: picture.material };
      return { roughness: original.roughness, target: picture.material.roughness };
    });
    console.log("glass", study);
    assert.ok(study.roughness > 0);
    for (const [name, x, z, yaw, pitch, y] of views.filter((v) => ["exit", "ahead"].includes(v[0]))) {
      assert.ok(await host.evaluate((e, p) => e.setLabWalk(p), { position: [x, y, z], yaw, pitch }));
      await frame(18);
      for (const mode of ["original", "off", "soft", "return"]) {
        await host.evaluate((e, mode) => {
          const { pane, original, picture } = e.glassTrial;
          pane.visible = mode !== "off";
          pane.material = mode === "soft" ? picture : original;
          e.labScene.requestFrame();
        }, mode);
        await frame(9);
        const eye = await host.evaluate((e) => e.getSceneEvidence().camera);
        results.push({ name, mode, eye });
        await page.screenshot({ path: path.join(out, name + "-" + mode + ".png") });
      }
    }
    fs.writeFileSync(path.join(out, "survey.json"), JSON.stringify({ study, light, results, errors, sources }, null, 2));
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
