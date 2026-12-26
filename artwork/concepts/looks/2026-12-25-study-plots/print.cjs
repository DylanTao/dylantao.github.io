// From the repository root. Use the running preview selected by VISUAL_BASE_URL.
const { chromium } = require("playwright");
const { publicRouteUrl } = require("../../../../test/visual/public-routes");
const { mkdirSync } = require("node:fs");
const folder = ".jekyll-cache/visual-qa/study-dec25";
mkdirSync(folder, { recursive: true });
(async () => {
  const browser = await chromium.launch();
  try {
    for (const slug of ["designweaver", "what-happened-and-why"]) {
      const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 794, height: 1123 }, reducedMotion: "reduce" });
      await page.goto(publicRouteUrl("/projects/" + slug + "/"), { waitUntil: "load" });
      await page.emulateMedia({ media: "print" });
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(
          [...document.querySelectorAll(".paper-story article img")].map(async (img) => {
            img.loading = "eager";
            await img.decode();
          })
        );
      });
      for (const format of ["A4", "Letter"]) {
        await page.pdf({
          path: folder + "/" + slug + "-" + format + ".pdf",
          format,
          margin: { top: "10mm", bottom: "10mm", left: "9mm", right: "9mm" },
          printBackground: false,
        });
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
