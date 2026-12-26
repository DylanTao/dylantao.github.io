const { webkit, chromium } = require("playwright");
const assert = require("node:assert/strict");
const { preparePage, collectRuntimeErrors } = require("../../../../test/visual/helpers");
const { publicRouteUrl } = require("../../../../test/visual/public-routes");
const fs = require("node:fs");
const folder = ".jekyll-cache/visual-qa/figures-dec25";
fs.mkdirSync(folder, { recursive: true });
(async () => {
  for (const engine of [webkit, chromium]) {
    const browser = await engine.launch();
    try {
      for (const width of [390, 368, 320]) {
        const page = await browser.newPage({ isMobile: true, hasTouch: true, viewport: { width, height: 920 } });
        page.setDefaultTimeout(12000);
        const errors = collectRuntimeErrors(page);
        await preparePage(page, "evening");
        await page.emulateMedia({ reducedMotion: "no-preference" });
        await page.goto(publicRouteUrl("/projects/designweaver/#results"), { waitUntil: "domcontentloaded" });
        await page.evaluate(() => document.fonts.ready);
        const time = page.locator(".dw-time");
        await time.scrollIntoViewIfNeeded();
        await time.locator("img").evaluate((img) => img.decode());
        await time.locator("input").press("End");
        assert.match(await time.locator("input").getAttribute("aria-valuetext"), /^16 minutes/);
        assert.equal(await time.locator("img").evaluate((img) => getComputedStyle(img).animationName), "none");
        const summary = page.locator(".dw-plot--iterations");
        const map = page.locator("#heatmaps");
        const name = engine.name() + "-" + width;
        assert.match(await summary.locator("[data-dw-hint]").innerText(), /Tap/);
        const h = await summary.evaluate((el) => el.offsetHeight);
        if (width >= 368) assert(h < 800, "mobile overview height " + h);
        const crops = await summary.locator(".dw-plate__window").evaluateAll((nodes) =>
          Promise.all(
            nodes.map(async (el) => {
              const img = el.querySelector("img");
              img.loading = "eager";
              await img.decode();
              return getComputedStyle(el).mixBlendMode;
            })
          )
        );
        assert.deepEqual(crops, ["screen", "screen", "screen"]);
        await summary.locator("input").check();
        if (width !== 320) await summary.screenshot({ path: folder + "/" + name + "-stats.png", animations: "disabled" });
        await summary.locator("input").uncheck();
        const heights = [];
        for (const id of ["image", "prompt", "edit"]) {
          await summary.locator("#dw-" + id + " button").tap();
          await map.locator("#map-" + id).waitFor({ state: "visible" });
          assert.equal(await map.getAttribute("data-current"), id);
          heights.push(await map.evaluate((el) => el.offsetHeight));
        }
        assert.equal(new Set(heights).size, 1, heights.join(","));
        const first = map.locator("#map-edit .dw-map__window").first();
        await first.tap();
        await map.locator('[data-x="82"]').tap();
        assert.equal(await map.getAttribute("data-highlight"), "");
        assert.equal(await map.locator('[data-x="82"]').getAttribute("aria-pressed"), "true");
        const excess = await page.evaluate(() =>
          Math.max(
            document.documentElement.scrollWidth - innerWidth,
            ...[...document.querySelectorAll(".dw-plot__row,.dw-map__row,.dw-map,.dw-plate")].map((e) => e.scrollWidth - e.clientWidth)
          )
        );
        if (width === 390) await map.screenshot({ path: folder + "/" + name + "-map.png", animations: "disabled" });
        console.log(name, "height", h, "overflow", excess, "errors", errors.length, "map heights", heights.join(","));
        assert(excess <= 1);
        assert.deepEqual(errors, []);
        await page.close();
      }
    } finally {
      await browser.close();
    }
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
