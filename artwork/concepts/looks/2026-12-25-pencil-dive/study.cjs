// Replays fixed dives in Graphite noir. Only the camera and the arrival avatar are pinned.
const { chromium } = require("playwright");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { PNG } = require("pngjs");
const base = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080";
const output = path.resolve(".jekyll-cache/visual-qa/pencil-dive", process.argv[2] || "test");
const read = (f) => fs.readFileSync(f, "utf8").replaceAll("\r\n", "\n");
const pin = JSON.parse(read("artwork/concepts/coastal-home/2026-12-24-room-views/steps-warm.json"))[0];
const position = JSON.parse(read("artwork/concepts/coastal-home/2026-12-24-dive/positions.json"))[0];
const poses = {
  outside: null,
  shelf: [-6, -16, -4, -0.45, 65],
  ...Object.fromEntries([-0.21, -0.147, -0.09, -0.03, 0.03, 0.09, 0.147, 0.21].map((d) => ["wave" + Math.round(100 * d * 10), [-6, -41, d, 0]])),
  shallow: [-6, -41, 1, -0.18],
  reef: [-6, -56, 3, -0.14],
  deep: [-6, -67, 8, -0.23],
  up: [-6, -56, 3, 1.55, 112],
  return: [-6, -16, -4, -0.45, 65],
};
function range(image) {
  const values = [];
  for (let y = Math.floor(image.height * 0.15); y < image.height * 0.85; y++) {
    for (let x = Math.floor(image.width * 0.15); x < image.width * 0.85; x++) {
      const i = (y * image.width + x) * 4;
      values.push(Math.round(0.2126 * image.data[i] + 0.7152 * image.data[i + 1] + 0.0722 * image.data[i + 2]));
    }
  }
  values.sort((a, b) => a - b);
  return values[Math.floor(values.length * 0.95)] - values[Math.floor(values.length * 0.05)];
}
async function run() {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-gpu-rasterization"] });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    page.on("console", (m) => {
      if (m.type() === "error") {
        errors.push(m.text());
        console.log(m.text().slice(0, 420));
      }
    });
    await page.clock.setFixedTime(new Date("2026-10-23T13:00:00-07:00"));
    await page.addInitScript(() => localStorage.setItem("coastal-home-visited", "1"));
    await page.route(/\/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
    await page.route(/\/assets\/js\/home-scene\/.*\.mjs/, (r) => {
      const url = new URL(r.request().url()),
        f = url.pathname.slice(1);
      if (url.origin !== base || !fs.existsSync(f)) return r.continue();
      let source =
        process.argv.includes("--baseline") && /\/(environment|pencil-world|print-look)\.mjs$/.test(f)
          ? execFileSync("git", ["show", "14c93de86:" + f], { encoding: "utf8" })
          : read(f);
      if (f.endsWith("/controller.mjs")) source = source.replace(pin.find, pin.replace).replace(position.find, position.replace);
      if (f.endsWith("/pencil-world.mjs")) source = source.replace("const quad =", "window.guide = material; const quad =");
      return r.fulfill({ body: source, contentType: "text/javascript" });
    });
    await page.goto(base + "/?scene-lab=1&sound=0&look=pencil", { waitUntil: "domcontentloaded" });
    await page.locator('[data-home-desk-mode="3d"]').click();
    const scene = page.locator("[data-home-desk-scene]");
    const canvas = scene.locator("canvas.home-desk-corner-canvas");
    await scene.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 165000 });
    console.log("Ready", await scene.evaluate((e) => [e.dataset.drawing, !!window.guide]));
    await scene.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1200);
    if (process.argv.includes("--screens")) {
      await require("../../coastal-home/2026-12-25-gate/screens.cjs")(page, scene, output, errors);
      await page.setViewportSize({ width: 1440, height: 1000 });
      await scene.scrollIntoViewIfNeeded();
    }
    await page.locator("[data-world-view]").click();
    await page.waitForFunction(
      () => document.querySelector("[data-home-desk-scene]").labScene.scene.getObjectByName("clifftop-flora")?.visible,
      null,
      { timeout: 60000 }
    );
    await page.waitForTimeout(1200);
    await scene.scrollIntoViewIfNeeded();
    const report = {};

    for (const night of [false, true]) {
      if (night) {
        await page
          .locator("[data-world-time]")
          .first()
          .evaluate((input) => {
            input.value = "1150";
            input.dispatchEvent(new Event("input", { bubbles: true }));
            input.dispatchEvent(new Event("change", { bubbles: true }));
          });
        await page.waitForTimeout(1400);
      }
      await page.evaluate((dark) => {
        const root = document.documentElement;
        root.dataset.artStyle = "pencil";
        root.dataset.theme = dark ? "dark" : "light";
        root.dataset.themeMode = dark ? "evening" : "afternoon";
      }, night);
      const selected = night
        ? { waveA: poses["wave-30"], waveB: poses.wave30, shallow: poses.shallow, reef: poses.reef, deep: poses.deep, up: poses.up }
        : poses;
      for (const [key, pose] of Object.entries(selected)) {
        const name = night ? "night-" + key : key;
        await scene.evaluate((e, p) => {
          window.under = p;
          e.labScene.requestFrame();
        }, pose);
        await page.waitForTimeout(key === "wave-210" ? 1850 : 520);
        await scene.locator(".home-world-dissolve").waitFor({ state: "hidden" });
        if (pose?.[2] > 0)
          await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]").getSceneEvidence().underwater?.submerged);
        const image = PNG.sync.read(await canvas.screenshot({ path: path.join(output, name + ".png") }));
        const stats = await scene.evaluate((e) => {
          const m = e.labScene.printLook.evidence();
          return {
            wave: guide.uniforms.printWave?.value,
            chalk: guide.uniforms.chalkNight.value,
            sun: guide.uniforms.printDay.value.x,
            depth: e.getSceneEvidence().underwater?.depth,
            submerged: guide.uniforms.printSubmerged.value,
            draws: m.structure?.draws,
            reads: m.textureReads,
          };
        });
        let grey = 0;
        for (let i = 0; i < image.data.length; i += 4) {
          const r = image.data[i],
            g = image.data[i + 1],
            b = image.data[i + 2];
          grey = Math.max(grey, Math.max(r, g, b) - Math.min(r, g, b));
        }
        report[name] = { ...stats, spread: grey, range: range(image) };
        console.log(name, report[name].range, grey, stats.chalk, stats.sun, stats.submerged, stats.draws);
        fs.writeFileSync(path.join(output, "report.json"), JSON.stringify({ report, errors }, null, 2));
      }
    }
    for (const [name, frame] of Object.entries(report)) {
      assert.equal(frame.chalk, Number(name.startsWith("night-")), name);
      assert.ok(frame.spread <= 2, name);
      if (!process.argv.includes("--baseline") && frame.wave === 1) {
        assert.ok(frame.range > 8, name);
        assert.equal(frame.reads, 5, name);
      }
    }
    if (!process.argv.includes("--baseline")) {
      assert.equal(report["wave-30"].draws, report.up.draws);
      assert.ok(report.return.draws > report.up.draws);
      assert.equal(report["night-waveA"].draws, report["night-up"].draws);
    }
    assert.equal(errors.length, 0);
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
