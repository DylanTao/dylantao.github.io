const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const out = path.resolve(".jekyll-cache/visual-qa/cel-timing"),
  tag = process.argv[2] || "current";
(async () => {
  const b = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const page = await b.newPage({
      viewport: { width: 1440, height: 1000 },
      deviceScaleFactor: 1,
      timezoneId: "America/Los_Angeles",
      reducedMotion: "reduce",
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.addInitScript(() => localStorage.setItem("coastal-home-visited", "1"));
    await page.clock.setFixedTime(new Date("2026-10-01T13:20:00-07:00"));
    await page.route(/\/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
    await page.goto("http://127.0.0.1:8080/?scene-lab=1&look=cosmic&sound=0", { waitUntil: "load" });
    const scene = page.locator("[data-home-desk-scene]");
    await page.locator('[data-home-desk-mode="3d"]').click();
    await scene.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 180000 });
    const controls = page.locator("[data-world-lab]");
    if (!(await controls.evaluate((e) => e.open))) await controls.locator("summary").first().click();
    await page.locator("[data-world-activity]").selectOption("work");
    await page.locator("[data-world-avatar]").selectOption("ghibli");
    await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]").dataset.avatar === "ghibli", null, { timeout: 90000 });
    await controls.locator("summary").first().click();
    const canvas = scene.locator("canvas").first();
    await canvas.scrollIntoViewIfNeeded();
    await page.mouse.move(0, 0);
    await page.waitForTimeout(1500);
    console.log(await scene.getAttribute("data-drawing"), await scene.getAttribute("data-animation"));
    await canvas.screenshot({ path: path.join(out, tag + "-room.png") });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.waitForTimeout(800);
    const rect = await canvas.boundingBox();
    await page.mouse.move(rect.x + rect.width * 0.76, rect.y + rect.height * 0.3);
    const frames = await scene.evaluate(async (e) => {
      const start = performance.now(),
        a = [];
      while (performance.now() - start < 3600) {
        await new Promise(requestAnimationFrame);
        const p = e.getSceneEvidence().characterPerformance;
        a.push([Math.round(performance.now() - start), p.seconds, p.phase, p.head, p.eye, p.blink]);
      }
      return a;
    });
    fs.writeFileSync(path.join(out, tag + "-room.json"), JSON.stringify(frames));
    console.log(
      frames.length,
      [...new Set(frames.map((f) => f[2]))],
      new Set(frames.filter((f) => f[2] === "acknowledge").map((f) => JSON.stringify(f[3]))).size,
      errors
    );
    assert(frames.some((f) => f[2] === "acknowledge"));
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})();
