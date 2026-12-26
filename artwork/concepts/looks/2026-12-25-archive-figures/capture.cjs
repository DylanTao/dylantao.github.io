const { chromium } = require("playwright");
const { preparePage } = require("../../../../test/visual/helpers");
const { publicRouteUrl } = require("../../../../test/visual/public-routes");
const fs = require("node:fs");
const folder = ".jekyll-cache/visual-qa/figures-dec25";
const prefix = process.argv[2] || "final";
const widths = process.argv.slice(3).map(Number);
fs.mkdirSync(folder, { recursive: true });
(async () => {
  const browser = await chromium.launch();
  try {
    for (const width of widths.length ? widths : [1440, 768, 390]) {
      const page = await browser.newPage({ viewport: { width, height: 1000 }, reducedMotion: "no-preference" });
      await preparePage(page, width === 390 || width === 1135 ? "evening" : "noon");
      const failures = [];
      page.on("pageerror", (e) => failures.push(e.message));
      await page.goto(publicRouteUrl("/projects/designweaver/"), { waitUntil: "domcontentloaded" });
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(
          [...document.querySelectorAll(".paper-story article img")].map((img) => {
            img.loading = "eager";
            return img.decode();
          })
        );
      });
      for (const [name, selector] of Object.entries({
        time: ".dw-time",
        language: ".dw-plot--language",
        iterations: ".dw-plot--iterations",
        maps: ".dw-map",
        experts: ".dw-plot--experts",
      })) {
        const figure = page.locator(selector);
        if (!(await figure.count())) continue;
        await figure.evaluate((el) => scrollBy({ top: el.getBoundingClientRect().top - 95, behavior: "instant" }));
        if (name === "maps") {
          await figure.locator('[data-map="edit"]').click();
          await figure.locator('[data-x="82"]').click();
        }
        if (name === "language" || name === "iterations") {
          const rect = await figure.boundingBox();
          await page.screenshot({
            path: folder + "/" + prefix + "-" + width + "-" + name + "-flow.png",
            clip: { x: 0, y: 0, width, height: Math.min(1000, rect.y + rect.height + 220) },
          });
        }
        await figure.screenshot({ path: folder + "/" + prefix + "-" + width + "-" + name + ".png", animations: "disabled" });
      }
      console.log(
        width,
        await page.evaluate(() => [
          document.querySelectorAll(".dw-map__window").length,
          document.documentElement.scrollWidth - innerWidth,
          document.documentElement.getAttribute("data-theme"),
        ]),
        failures
      );
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
