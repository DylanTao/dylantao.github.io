const { chromium, webkit } = require("playwright");
const { preparePage, collectRuntimeErrors } = require("../../../../test/visual/helpers");
(async () => {
  const engine = process.env.WEBKIT ? webkit : chromium;
  const browser = await engine.launch();
  try {
    for (const width of (process.env.WIDTHS || "1440,390").split(",").map(Number)) {
      const page = await browser.newPage({ viewport: { width, height: 1000 }, hasTouch: width <= 768, reducedMotion: "reduce" });
      await preparePage(page, width === 390 ? "dark" : "light");
      const errors = collectRuntimeErrors(page);
      await page.goto((process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080") + "/projects/what-happened-and-why/", {
        waitUntil: "domcontentloaded",
      });
      await page.evaluate(() => document.fonts.ready);
      for (const [section, name] of [
        ["#when-to-cite-heading", "demo"],
        ["#contributions-heading", "proposal"],
      ]) {
        await page.locator(section).evaluate((el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
        await page.screenshot({
          path: ".jekyll-cache/visual-qa/whw/" + (process.env.PHASE || "final") + "-" + name + "-" + width + ".png",
          animations: "disabled",
        });
      }
      await page.locator("[name=lamp-edit][value=finish]").check();
      await page
        .locator(".trace-example")
        .screenshot({ path: ".jekyll-cache/visual-qa/whw/" + (process.env.PHASE || "final") + "-finish-" + width + ".png", animations: "disabled" });
      console.log(width, errors);
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
