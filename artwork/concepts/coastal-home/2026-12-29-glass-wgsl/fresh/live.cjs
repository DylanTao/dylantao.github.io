// Normal local coast startup, with unmodified served modules. Use a new
// browser context for each light and save the first view before any controls.
const { chromium } = require("playwright"),
  { PNG } = require("pngjs");
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict"),
  crypto = require("node:crypto");
const out = path.resolve(process.argv[2]);
fs.mkdirSync(out);
const views = [
  ["larger", [8.7, -6.8891, -8.5339], [1, 2.439, -2.546], 43],
  ["smaller", [-12.07, -6.7307, -15.265], [-1.18, 2.26, -1.56], 42],
];
function delta(a, b) {
  let changed = 0,
    peak = 0;
  for (let i = 0; i < a.length; i += 4) {
    const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));
    if (d > 2) changed++;
    peak = Math.max(peak, d);
  }
  return { changed, peak };
}
(async () => {
  const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  const results = [];
  try {
    for (const [light, date] of [
      ["afternoon", "2026-12-25T16:15:00-08:00"],
      ["noon", "2026-04-02T12:53:00-07:00"],
    ]) {
      const page = await browser.newPage({
        viewport: { width: 1024, height: 640 },
        deviceScaleFactor: 1,
        reducedMotion: "reduce",
        timezoneId: "America/Los_Angeles",
      });
      const errors = [],
        sources = {};
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text().slice(0, 180));
      });
      page.on("response", async (r) => {
        const url = new URL(r.url());
        if (/\/(north-cap|controller|coastal-surf-material)\.mjs$/.test(url.pathname))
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
      const state = await host.evaluate((e) => {
        const lab = e.labScene;
        let rock, glass;
        lab.scene.traverse((o) => {
          if (o.material?.name === "golden coastal sandstone" && o.geometry.attributes.position.count === 26751) rock = o;
          if (o.material?.name === "tide pool sea glass") glass = o;
        });
        const p = rock.geometry.attributes.position;
        lab.setTemporalEnabled(false);
        lab.stepResolution(1);
        if (!lab.captureSurfTime(5)) throw Error("Surf study time unavailable");
        return {
          rings: [
            [688, -6.85],
            [13183, -7.01],
          ].map(([i, y]) => Array.from({ length: 64 }, (_, k) => p.getY(i + k)).filter((h) => Math.abs(h - y) < 1e-5).length),
          glassVisible: glass.visible,
          sun: lab.sun.position.toArray(),
          shade: lab.sun.intensity,
          glassTriangles: glass.geometry.index.count / 3,
        };
      });
      console.log("ready", state);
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
      for (const [name, target, [a, h, c], fov] of views) {
        const radius = Math.hypot(a, h, c);
        await host.evaluate((e, pose) => e.setLabCamera(pose), { target, radius, fov, yaw: Math.atan2(a, c), pitch: Math.asin(h / radius) });
        await frame(13);
        const colors = [];
        for (const trial of ["original", "hidden", "repeat"]) {
          if (trial !== "original")
            await host.evaluate(
              (e, show) =>
                e.labScene.scene.traverse((o) => {
                  if (o.material?.name === "tide pool sea glass") o.visible = show;
                }),
              trial === "repeat"
            );
          await frame(4);
          const id = light + "-" + name + (trial === "original" ? "" : "-" + trial);
          colors.push(PNG.sync.read(await page.screenshot({ path: path.join(out, id + ".png") })).data);
        }
        const row = { light, name, glass: delta(colors[0], colors[1]), repeat: delta(colors[0], colors[2]) };
        if (process.env.POOL_MOTION === "1") {
          // Hold the main camera still. Count only the pixels that disappear
          // with the surface, so clouds and wildlife cannot pass the check.
          const sample = async (second) => {
            const step = await host.evaluate((e, s) => e.labScene.captureSurfTime(s), second);
            assert.equal(step, true);
            await frame(4);
            return PNG.sync.read(await page.screenshot()).data;
          };
          const base = name === "larger" ? 5 : 6;
          function wetDelta(a, b) {
            let n = 0,
              sum = 0,
              peak = 0,
              area = 0;
            for (let i = 0; i < a.length; i += 4) {
              let mask = 0,
                d = 0;
              for (let k = i; k < i + 3; k++) {
                mask = Math.max(mask, Math.abs(colors[0][k] - colors[1][k]));
                d = Math.max(d, Math.abs(a[k] - b[k]));
              }
              if (mask <= 2) continue;
              area++;
              if (d > 2) n++;
              sum += d;
              peak = Math.max(peak, d);
            }
            return { area, changed: n, mean: sum / area, peak };
          }
          const start = await sample(base),
            step = await sample(base + 1 / 60),
            late = await sample(base + 0.35),
            held = await sample(base + 0.35);
          row.motion = { oneFrame: wetDelta(start, step), after350ms: wetDelta(start, late), held: wetDelta(late, held) };
          assert(row.motion.after350ms.changed > 0.15 * row.motion.after350ms.area);
          assert.equal(row.motion.held.changed, 0);
          if (name === "larger") await sample(6);
        }
        console.log(row);
        results.push({ ...row, date, state, sources, errors });
      }
      await page.close();
      fs.writeFileSync(path.join(out, "live.json"), JSON.stringify(results, null, 2) + "\n");
    }
    for (const r of results) {
      assert.deepEqual(r.state.rings, [64, 64]);
      assert.equal(r.state.glassVisible, true);
      assert.equal(r.state.glassTriangles, 124);
      assert.deepEqual(r.errors, []);
      assert(r.glass.changed > r.repeat.changed + 1000);
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
