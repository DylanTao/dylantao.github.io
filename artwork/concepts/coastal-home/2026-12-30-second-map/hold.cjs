// Hold only the wider worker replies. All floor data and user inputs are real.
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
    const date = "2026-12-25T20:45:00-08:00";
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
    await page.addInitScript(() => {
      window.hold = true;
      window.heldMaps = [];
      window.Worker = class extends Worker {
        constructor(url, opts) {
          super(url, opts);
          if (!String(url).includes("walk-field-worker")) return;
          this.addEventListener("message", (event) => {
            if (!window.hold || event.data?.type !== "field" || event.data.version < 2) return;
            event.stopImmediatePropagation();
            window.heldMaps.push(() => this.dispatchEvent(new MessageEvent("message", { data: event.data })));
          });
        }
      };
    });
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
    console.log("served", JSON.stringify(sources["controller.mjs"]));
    const button = page.locator("[data-world-walk]").first();

    await page.waitForFunction(() => window.heldMaps?.length > 0, null, { timeout: 50000 });
    const walk = () =>
      host.evaluate((e) => {
        const w = e.getSceneEvidence().walk;
        return {
          active: w.active,
          ready: w.ready,
          placed: w.placed,
          pending: w.pendingEntry,
          caption: document.querySelector("[data-world-status]").textContent.trim(),
        };
      });
    const initial = await walk();
    console.log("map held", initial);
    assert.equal(initial.ready, true);
    await button.click();
    await page.waitForTimeout(330);
    const first = await walk();
    console.log("first", first);
    await sample("waiting");
    assert.equal(first.active, false);
    assert.equal(first.pending, true);
    assert.equal(first.caption, "Preparing to walk…");
    await page.keyboard.press("v");
    await page.waitForTimeout(220);
    const stopped = await walk();
    assert.equal(stopped.pending, false);
    assert.equal(stopped.active, false);
    await button.click();
    await page.waitForTimeout(200);
    const second = await walk();
    assert.equal(second.pending, true);
    assert.equal(second.active, false);
    const delivered = await page.evaluate(() => {
      const count = window.heldMaps.length;
      window.hold = false;
      for (const deliver of window.heldMaps.splice(0)) deliver();
      return count;
    });
    await page.waitForFunction(
      () => {
        const w = document.querySelector("[data-home-desk-scene]").getSceneEvidence().walk;
        return w.active && w.ready && w.placed && !w.provisional;
      },
      null,
      { timeout: 10000 }
    );
    const bench = await sample("bench");
    assert.equal(bench.caption, "Walking · Speakeasy");
    assert.ok(Math.abs(bench.position[0] + 9.785) < 0.02 && Math.abs(bench.position[2] + 9.15) < 0.02);
    assert.deepEqual(errors, []);
    fs.writeFileSync(path.join(out, "wait.json"), JSON.stringify({ delivered, initial, first, stopped, second, bench, errors, sources }, null, 2));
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
