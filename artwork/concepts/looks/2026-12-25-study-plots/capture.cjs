// Run from the repository root, with NO_WEBSERVER and VISUAL_BASE_URL for a running site.
const { chromium } = require("playwright");
const { preparePage } = require("../../../../test/visual/helpers");
const { publicRouteUrl } = require("../../../../test/visual/public-routes");
const folder = ".jekyll-cache/visual-qa/study-dec25";

(async () => {
  const browser = await chromium.launch();
  try {
    for (const [name, slug, width, theme, selector, control] of [
      ["session", "designweaver", 1440, "light", "#results"],
      ["language", "designweaver", 1440, "light", ".dw-plot--language", ".dw-plot--language input"],
      ["ratings", "designweaver", 390, "dark", ".dw-plot--survey"],
      ["joint-aligned", "what-happened-and-why", 1280, "light", "#contributions-heading", ".trace-joint input"],
    ]) {
      const page = await browser.newPage({ viewport: { width, height: width === 390 ? 1110 : 965 }, reducedMotion: "reduce" });
      await preparePage(page, theme);
      await page.goto(publicRouteUrl("/projects/" + slug + "/"), { waitUntil: "domcontentloaded" });
      await page.evaluate(() => document.fonts.ready);
      if (control) await page.locator(control).check();
      await page.locator(selector).evaluate((el) => window.scrollBy({ top: el.getBoundingClientRect().top - 93, behavior: "instant" }));
      await page.waitForTimeout(500);
      await page.screenshot({ path: folder + "/" + name + ".png", animations: "disabled" });
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
