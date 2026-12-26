// Run against an existing preview with NO_WEBSERVER=1 and VISUAL_BASE_URL set.
const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require("playwright");
const { preparePage, collectRuntimeErrors, screenshotDiffRatio } = require("./helpers");
const { publicRouteUrl } = require("./public-routes");
const folder = ".jekyll-cache/visual-qa/paper-drawings";

async function check(browser, width, theme, reducedMotion) {
  const page = await browser.newPage({
    viewport: { width, height: 1000 },
    hasTouch: width < 500,
    reducedMotion,
  });
  page.setDefaultTimeout(7000);
  await preparePage(page, theme);
  const errors = collectRuntimeErrors(page);
  const capture = (object, name) =>
    object.screenshot({
      path: path.join(folder, width + "-" + name + ".png"),
      animations: "disabled",
    });
  const open = async (slug, scope, motionTarget) => {
    await page.goto(publicRouteUrl("/projects/" + slug + "/"));
    await page.evaluate(() => document.fonts.ready);
    const area = page.locator(scope);
    await area.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    assert(await area.getByRole("img").isVisible());
    assert(await area.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    const duration = await page
      .locator(motionTarget)
      .first()
      .evaluate((el) => getComputedStyle(el).transitionDuration);
    if (reducedMotion === "reduce") assert(!parseFloat(duration));
    return area;
  };
  const palette = await open("designweaver", "[data-dw-scaffold-ready]", ".dw-chair__bamboo");
  const chair = palette.locator(".dw-chair svg");
  // Compare the rendered drawing itself on reset. The companion can move through a screenshot's empty corners.
  const chairState = () =>
    chair.locator("g, path, use").evaluateAll((parts) =>
      parts.map((part) => {
        const { fill, opacity } = getComputedStyle(part);
        return [fill, opacity];
      })
    );
  const sessionState = await chairState();
  const original = await capture(chair, "chair");
  const originalPrompt = await palette.locator("output").textContent();
  const press = async (name) => {
    const button = palette.getByRole("button", { name, exact: true });
    if (width < 500) await button.tap();
    else await button.press("Space");
    assert.equal(await button.getAttribute("aria-pressed"), "true");
  };
  await press("Frame, Industrial Metal");
  assert.equal(await palette.getByRole("button", { name: "Industrial Metal", exact: true }).getAttribute("aria-pressed"), "true");
  assert.match(await palette.locator("output").textContent(), /industrial metal/);
  const metal = await capture(chair, "metal");
  const frameChange = screenshotDiffRatio(original, metal);
  assert(frameChange > 0.003);
  await press("Mustard Yellow");
  const yellow = await capture(chair, "bands");
  const bandChange = screenshotDiffRatio(metal, yellow);
  assert(bandChange > 0.003);
  await press("Bamboo seat and backrest");
  assert.equal(await palette.getByRole("button", { name: "Back, Bamboo seat and backrest" }).getAttribute("aria-pressed"), "true");
  const bamboo = await capture(chair, "slats");
  const materialChange = screenshotDiffRatio(bamboo, yellow);
  assert(materialChange > 0.003);
  await capture(palette, "palette");
  await palette.locator("[data-dw-reset]").click();
  assert.equal(await palette.locator("output").textContent(), originalPrompt);
  assert(
    await palette
      .locator("[data-dw-tag]")
      .first()
      .evaluate((el) => el === document.activeElement)
  );
  await capture(chair, "reset");
  assert.deepEqual(await chairState(), sessionState);
  await capture(palette, "session");

  const lamp = await open("what-happened-and-why", ".trace-example", ".trace-lamp .tr-shape");
  const scene = lamp.locator(".trace-lamp > svg");
  const labelInk = await lamp.locator(".trace-lamp figcaption").evaluate((el) => getComputedStyle(el).color);
  assert.equal(labelInk, await lamp.evaluate((el) => getComputedStyle(el).color));
  const steps = [];
  for (const [name, answer, outcome, shade] of [
    ["Shape", "I wanted the round shade.", "Round and copper", "#trace-dome"],
    ["Finish", "I wanted to keep the green.", "Flared and green", "#trace-flare"],
    ["Skip", "Undo without answering", "Round and green", "#trace-dome"],
  ]) {
    const radio = lamp.getByRole("radio", { name: answer, exact: true });
    if (width < 500) await lamp.locator("label").filter({ hasText: answer }).tap();
    else if (name === "Shape") await radio.focus();
    else await page.keyboard.press("ArrowRight");
    assert(await radio.isChecked());
    const result = lamp.locator(".trace-lamp figcaption > span:visible");
    assert.equal(await result.count(), 1);
    assert.equal(await radio.getAttribute("aria-describedby"), await result.getAttribute("id"));
    assert((await result.innerText()).startsWith(outcome));
    const current = scene.locator("use.tr-" + name.toLowerCase());
    assert.equal(await current.getAttribute("href"), shade);
    assert.equal(await scene.locator("use:visible").count(), 1);
    if (name === "Skip") {
      const original = lamp.locator('.trace-episode__history use[href="#trace-dome"]');
      const ink = (el) => getComputedStyle(el).fill;
      assert.equal(await current.evaluate(ink), await original.evaluate(ink));
    }
    steps.push(await capture(scene, name));
    assert.equal(await current.evaluate((el) => getComputedStyle(el).opacity), "1");
    await capture(lamp, "lamp-" + name);
  }
  const finishChange = screenshotDiffRatio(steps[0], steps[1]);
  const skipChange = screenshotDiffRatio(steps[1], steps[2]);
  assert(finishChange > 0.003 && skipChange > 0.003);
  assert.deepEqual(errors, []);
  console.log({ width, theme, reducedMotion, frameChange, bandChange, materialChange, finishChange, skipChange });
  await page.close();
}

(async () => {
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  try {
    await check(browser, 1440, "light", "no-preference");
    await check(browser, 390, "dark", "reduce");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
