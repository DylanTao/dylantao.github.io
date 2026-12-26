// Replays the unmodified and candidate Field notes shaders on fixed, reduced-motion coastal views.
const { chromium } = require("playwright");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { PNG } = require("pngjs");
const base = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080";
const output = path.resolve(".jekyll-cache/visual-qa/drawn-material", process.argv[2] || "test");
const read = (f) => fs.readFileSync(f, "utf8").replaceAll("\r\n", "\n");
const old = execFileSync("git", ["show", "70b197adc:assets/js/home-scene/field-guide.mjs"], { encoding: "utf8" });
const fragment = (code) => code.split("fragmentShader:")[1].split(String.fromCharCode(96))[1];
const pin = JSON.parse(read("artwork/concepts/coastal-home/2026-12-24-room-views/steps-warm.json"))[0];
const position = JSON.parse(read("artwork/concepts/coastal-home/2026-12-24-dive/positions.json"))[0];
const shaders = { before: fragment(old), after: fragment(read("assets/js/home-scene/field-guide.mjs")) };
const poses = {
  outside: null,
  shore: [-6, -11, -7, -1.22, 62],
  shelf: [-6, -16, -4, -0.45, 65],
  shallow: [-6, -41, 1, -0.18],
  reef: [-6, -56, 3, -0.14],
  deep: [-6, -67, 8, -0.23],
  up: [-6, -56, 3, 1.55, 112],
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
      let source = read(f);
      if (f.endsWith("/controller.mjs")) source = source.replace(pin.find, pin.replace).replace(position.find, position.replace);
      if (f.endsWith("/print-look.mjs")) source = source.replace("const drawingReef = () =>", "const drawingReef = () => !window.oldGuide &&");
      if (f.endsWith("/field-guide.mjs")) source = source.replace("const quad =", "window.guide = material; const quad =");
      return r.fulfill({ body: source, contentType: "text/javascript" });
    });
    await page.goto(base + "/?scene-lab=1&sound=0&look=field-guide", { waitUntil: "domcontentloaded" });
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
    for (const [name, pose] of Object.entries({ ...poses, return: poses.shore })) {
      const snaps = [];
      const reads = [];
      const draws = [];
      for (const [version, code] of Object.entries(shaders)) {
        await scene.evaluate(
          (e, { pose, code, version }) => {
            window.oldGuide = version === "before";
            window.under = pose;
            window.guide.fragmentShader = code;
            window.guide.needsUpdate = true;
            e.labScene.requestFrame();
          },
          { pose, code, version }
        );
        await page.waitForTimeout(700);
        if (pose?.[2] > 0)
          await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]").getSceneEvidence().underwater?.submerged);
        await scene.locator(".home-world-dissolve").waitFor({ state: "hidden" });
        snaps.push(PNG.sync.read(await canvas.screenshot({ path: path.join(output, name + "-" + version + ".png") })));
        const info = await scene.evaluate((e) => e.labScene.printLook.evidence());
        reads.push(info.textureReads);
        draws.push(info.structure.draws);
      }
      report[name] = await scene.evaluate((e) => ({
        submerged: guide.uniforms.printSubmerged.value,
        height: guide.uniforms.printWorld.value.elements[13],
        sea: guide.uniforms.printSea.value.x,
        day: guide.uniforms.printDay.value.x,
        resolution: guide.uniforms.printResolution.value.toArray(),
      }));
      report[name].range = snaps.map(range);
      report[name].reads = reads;
      report[name].draws = draws;
      assert.equal(report[name].submerged, Boolean(pose?.[2] > 0));
      if (report[name].submerged) {
        assert.ok(report[name].range[1] > 8, name);
        assert.equal(draws[0], draws[1]);
      }
      {
        let delta = 0;
        for (let i = 0; i < snaps[0].data.length; i += 4) {
          let d = 0;
          for (let j = 0; j < 3; j++) d += Math.abs(snaps[0].data[i + j] - snaps[1].data[i + j]);
          if (d > 15) delta++;
        }
        report[name].fraction = +(delta / (snaps[0].width * snaps[0].height)).toFixed(5);
      }
      console.log(name, report[name]);
    }
    for (const tier of ["low", "standard", "high"]) {
      await scene.evaluate(
        (e, { pose, tier }) => {
          e.setQualityTier(tier);
          window.under = pose;
          e.labScene.requestFrame();
        },
        { pose: poses.shallow, tier }
      );
      await page.waitForTimeout(760);
      const capture = PNG.sync.read(await canvas.screenshot({ path: path.join(output, tier + ".png") }));
      report[tier] = await scene.evaluate((e) => ({ tier: e.getSceneEvidence().quality?.tier, submerged: guide.uniforms.printSubmerged.value }));
      report[tier].range = range(capture);
      assert.equal(report[tier].tier, tier);
      assert.ok(report[tier].submerged && report[tier].range > 8, tier);
    }
    fs.writeFileSync(path.join(output, "report.json"), JSON.stringify({ report, errors }, null, 2));
    assert.equal(errors.length, 0);
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
