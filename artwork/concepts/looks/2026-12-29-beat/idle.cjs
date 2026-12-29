const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict"),
  { chromium } = require("playwright");
const base = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080",
  out = process.env.OUT || ".jekyll-cache/visual-qa/day-1229";
(async () => {
  const b = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    for (const [look, first] of Object.entries({
      realistic: "apple",
      cosmic: "spark",
      "field-guide": "leaf",
      pencil: "triangle",
      paint: "peach",
      thermal: "ember",
      silkscreen: "square",
    })) {
      const page = await b.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, timezoneId: "America/Los_Angeles" });
      const faults = [];
      page.on("pageerror", (e) => faults.push(e.message));
      await page.route(/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
      await page.goto(base + "/projects/designweaver/?look=" + look, { waitUntil: "domcontentloaded" });
      const el = page.locator(".duh-companion");
      await page.waitForFunction(() => document.querySelector(".duh-companion")?.getDuhEvidence?.()?.arrived);
      const time = async () =>
        el.evaluate((e) => {
          const { form, life, look } = e.getDuhEvidence();
          return { form, t: life.time, look };
        });
      await page.waitForFunction(() => document.querySelector(".duh-companion").getDuhEvidence().form !== "dot", null, { timeout: 30000 });
      await page.waitForTimeout(1080);
      const evidence = await time();
      console.log(look, evidence);
      assert.equal(evidence.look, look);
      assert.equal(evidence.form, first);
      const bounds = await el.boundingBox(),
        clip = {
          x: Math.max(0, Math.min(1280 - 136, bounds.x + bounds.width / 2 - 68)),
          y: Math.max(0, Math.min(800 - 136, bounds.y + bounds.height / 2 - 68)),
          width: 136,
          height: 136,
        };
      await page.screenshot({ path: path.join(out, "idle-" + look + ".png"), clip });
      await page.waitForFunction(() => document.querySelector(".duh-companion").getDuhEvidence().form === "dot", null, { timeout: 30000 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.waitForTimeout(370);
      const after = await time();
      assert.equal(after.form, "dot");
      assert.deepEqual(faults, []);
      await page.context().close();
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
