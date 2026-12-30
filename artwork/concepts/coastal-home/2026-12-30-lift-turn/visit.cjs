// Use the regular local coast startup. Use a new
// browser context for each light and save the first view before any controls.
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
    await page.locator('[data-world-destination="speakeasy"]').first().click();
    await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]").getSceneEvidence().walk.destination === "speakeasy", null, {
      timeout: 45000,
    });
    const button = page.locator("[data-world-walk]").first();

    await page.waitForTimeout(1100);
    if ((await button.getAttribute("aria-pressed")) !== "true") {
      if (process.env.BUTTON) await button.click();
      else await page.keyboard.press("v");
    }
    await page.waitForTimeout(3500);
    console.log(
      "state",
      await host.evaluate((e) => {
        const w = e.getSceneEvidence().walk;
        return [
          w.active,
          w.ready,
          w.placed,
          w.provisional,
          w.pendingEntry,
          w.destination,
          e.getSceneEvidence().currentRoom,
          document.querySelector("[data-world-status]").textContent,
        ];
      })
    );

    await page
      .waitForFunction(
        () => {
          const w = document.querySelector("[data-home-desk-scene]").getSceneEvidence().walk;
          return w.active && w.ready && w.placed && !w.provisional;
        },
        null,
        { timeout: 30000 }
      )
      .catch(async (error) => {
        await sample("loading");
        throw error;
      });
    await page.waitForTimeout(1300);
    await sample("bench");
    async function move(key, kind, target) {
      await page.keyboard.down(key);
      try {
        await page.waitForFunction(
          ({ kind, target }) => {
            const w = document.querySelector("[data-home-desk-scene]").getSceneEvidence().walk;
            if (kind === "turn") return Math.cos(w.yaw - target) > 0.997;
            return kind === "west" ? w.position[0] < target : w.position[0] > target;
          },
          { kind, target },
          { timeout: 13000 }
        );
      } catch (err) {
        await page.keyboard.up(key);
        await sample("blocked");
        throw err;
      } finally {
        await page.keyboard.up(key);
      }
    }
    await move("ArrowRight", "turn", -1.68);
    await move("w", "west", -11.92);
    await sample("lift");
    await move("ArrowRight", "turn", Math.PI);
    const wall = await sample("wall");
    await move("ArrowRight", "turn", Math.PI / 2);
    const booth = await sample("booth");
    await move("ArrowRight", "turn", 0);
    const speaker = await sample("speaker");
    await move("ArrowLeft", "turn", Math.PI / 2);
    await move("w", "east", -10.01);
    const window = await sample("window");
    fs.writeFileSync(path.join(out, "visit.json"), JSON.stringify({ light, results, errors, sources }, null, 2));
    assert.equal(wall.caption, "Booth to your right");
    assert.equal(speaker.caption, "Terrace to your left");
    assert.equal(booth.caption, "Walking · Speakeasy");
    assert.equal(window.caption, "Walking · Speakeasy");
    assert.deepEqual(errors, []);
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
