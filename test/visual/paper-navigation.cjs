// Run with NO_WEBSERVER=1 and VISUAL_BASE_URL set to the integrated preview.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { preparePage, collectRuntimeErrors } = require("./helpers");
const { publicRouteUrl } = require("./public-routes");

async function checkPaper(page, slug) {
  await page.setViewportSize({ width: 1440, height: 844 });
  await page.goto(publicRouteUrl("/projects/" + slug + "/"));
  await page.evaluate(() => document.fonts.ready);
  const rail = page.locator(".chapter-rail");
  const links = rail.getByRole("link");
  for (const width of [1920, 1440, 1280, 1024, 768, 320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const margin = width >= 1280;
    await page.locator(margin ? '.chapter-rail[data-mode="margin"]' : '.chapter-rail[data-mode="inline"]').waitFor();
    assert.equal(await rail.count(), 1);
    assert.equal(await page.locator("#navbar .chapter-rail").count(), 0);
    assert(await page.locator(".site-brand-home").isVisible());
    assert.equal(await page.locator(".project-navigation").count(), 1);
    await rail.locator(".chapter-rail-toggle").waitFor({ state: "hidden" });
    const state = await page.evaluate(() => {
      const rect = (selector) => document.querySelector(selector).getBoundingClientRect();
      const bar = rect(".chapter-rail"),
        body = rect(".paper-story article"),
        opening = rect(".paper-opening");
      const chapters = [...document.querySelectorAll(".chapter-rail-link")];
      const destinations = [...document.querySelectorAll(".project-navigation a")];
      const end = destinations.at(-1).getBoundingClientRect();
      return {
        gap: body.left - bar.right,
        marginCenterError: Math.abs((bar.left + bar.right) / 2 - body.left / 2),
        viewportCenterError: Math.abs((bar.top + bar.bottom) / 2 - innerHeight / 2),
        leftAligned: Math.abs(chapters[0].getBoundingClientRect().left - body.left) < 1,
        labels: chapters.map((a) => a.textContent),
        visible:
          getComputedStyle(document.querySelector(".chapter-rail")).opacity === "1" &&
          chapters.every((a) => getComputedStyle(a.querySelector(".chapter-rail-label")).opacity === "1"),
        current: chapters.filter((a) => a.matches('[aria-current="location"]')).map((a) => a.hash),
        markerDuration: getComputedStyle(document.querySelector(".chapter-rail-list"), "::after").transitionDuration,
        afterOpening: bar.top >= opening.bottom - 1,
        onOneLine: chapters.every((a) => a.offsetTop === chapters[0].offsetTop),
        targets: chapters.every(
          (a) => document.getElementById(a.hash.slice(1)) && a.getBoundingClientRect().height >= 44 && a.getBoundingClientRect().width >= 44
        ),
        groupAligned: destinations.every((a) => getComputedStyle(a).textAlign === "right") && end.right <= body.right + 1,
        cornerGap: innerWidth - end.right,
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    assert(state.visible && state.overflow <= 1 && state.groupAligned, JSON.stringify(state));
    assert.equal(state.labels[0], "Abstract");
    assert.equal(state.labels.at(-1), "Cite");
    assert.equal(state.labels.length, await page.locator(".reading-flow > h2[data-chapter-title]").count());
    if (width >= 576) assert(state.cornerGap >= 66);
    if (margin) {
      assert(state.gap >= 12);
      assert(state.marginCenterError <= 1 && state.viewportCenterError <= 1, JSON.stringify(state));
      assert.deepEqual(state.current, ["#abstract-heading"]);
      assert.equal(state.markerDuration, "0s");
      const second = await links.nth(1).getAttribute("href");
      await page.locator(second).evaluate((heading) => heading.scrollIntoView({ block: "start", behavior: "instant" }));
      await rail.locator(`[aria-current="location"][href="${second}"]`).waitFor();
      const movement = await rail.locator("ol").evaluate((list) => new DOMMatrix(getComputedStyle(list, "::after").transform).m42);
      const row = await links.first().boundingBox();
      assert(Math.abs(movement - row.height) < 1);
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      await rail.locator('[aria-current="location"][href="#abstract-heading"]').waitFor();
    } else assert(state.afterOpening && state.leftAligned && state.onOneLine && state.targets, JSON.stringify(state));
  }
  const target = await links.nth(1).getAttribute("href");
  await links.nth(1).press("Enter");
  await page.waitForFunction((hash) => location.hash === hash && document.activeElement === document.getElementById(hash.slice(1)), target);
  assert(
    await page.locator(target).evaluate((heading) => {
      const top = heading.getBoundingClientRect().top;
      return top >= document.getElementById("navbar").getBoundingClientRect().bottom && top < innerHeight / 2;
    })
  );
  assert(await page.locator(".site-brand-name").isVisible());
  console.log(slug, "centered section guide, active marker, seven widths, keyboard jump and desktop clearance passed");
}

(async () => {
  // A classic scrollbar takes room from both margins even when 100vw is unchanged.
  const browser = await chromium.launch({
    ignoreDefaultArgs: ["--hide-scrollbars"],
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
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
