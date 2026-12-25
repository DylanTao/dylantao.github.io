// Run with NO_WEBSERVER=1 and VISUAL_BASE_URL set to the integrated preview.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { preparePage, collectRuntimeErrors } = require("./helpers");
const { publicRouteUrl } = require("./public-routes");

async function checkPaper(page, slug) {
  await page.goto(publicRouteUrl("/projects/" + slug + "/"));
  await page.evaluate(() => document.fonts.ready);
  const rail = page.locator(".chapter-rail");
  const links = rail.getByRole("link");
  for (const width of [1440, 1280, 1024, 768, 320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const margin = width >= 1280;
    await page.locator(margin ? '.chapter-rail[data-mode="margin"]' : '.chapter-rail[data-mode="inline"]').waitFor();
    assert.equal(await rail.count(), 1);
    assert.equal(await page.locator("#navbar .chapter-rail").count(), 0);
    assert(await page.locator(".site-brand-home").isVisible());
    assert.equal(await page.locator(".project-navigation").count(), 1);
    await rail.locator(".chapter-rail-toggle").waitFor({ state: "hidden" });
    await links.first().focus();
    const state = await page.evaluate(() => {
      const rect = (selector) => document.querySelector(selector).getBoundingClientRect();
      const bar = rect(".chapter-rail"),
        body = rect(".paper-story article"),
        opening = rect(".paper-opening");
      const chapters = [...document.querySelectorAll(".chapter-rail-link")];
      const destinations = [...document.querySelectorAll(".project-navigation a")];
      const end = destinations.at(-1).getBoundingClientRect();
      return {
        gap: bar.left - body.right,
        afterOpening: bar.top >= opening.bottom - 1,
        onOneLine: chapters.every((a) => a.offsetTop === chapters[0].offsetTop),
        targets: chapters.every((a) => document.getElementById(a.hash.slice(1)) && a.getBoundingClientRect().height >= 44),
        groupAligned: destinations.every((a) => getComputedStyle(a).textAlign === "right") && end.right <= body.right + 1,
        cornerGap: innerWidth - end.right,
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    assert(state.overflow <= 1 && state.groupAligned);
    if (width >= 576) assert(state.cornerGap >= 66);
    if (margin) assert(state.gap >= 12);
    else assert(state.afterOpening && state.onOneLine && state.targets);
  }
  const target = await links.nth(1).getAttribute("href");
  await links.nth(1).press("Enter");
  await page.waitForFunction((hash) => location.hash === hash && document.activeElement === document.getElementById(hash.slice(1)), target);
  assert(await page.locator(".site-brand-name").isVisible());
  console.log(slug, "one chapter rail, six widths, keyboard jump and desktop clearance passed");
}

(async () => {
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  try {
    const page = await browser.newPage({ reducedMotion: "reduce" });
    page.setDefaultTimeout(6500);
    await preparePage(page, "afternoon");
    const errors = collectRuntimeErrors(page);
    for (const slug of ["designweaver", "what-happened-and-why"]) await checkPaper(page, slug);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
