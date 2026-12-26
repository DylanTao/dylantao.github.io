// Run against an existing preview with NO_WEBSERVER=1 and VISUAL_BASE_URL set.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { preparePage, collectRuntimeErrors } = require("./helpers");
const { publicRouteUrl } = require("./public-routes");

async function check(browser, width, mode, reducedMotion) {
  const page = await browser.newPage({ viewport: { width, height: 1000 }, reducedMotion });
  page.setDefaultTimeout(6000);
  await preparePage(page, mode);
  const errors = collectRuntimeErrors(page);
  await page.goto(publicRouteUrl("/projects/what-happened-and-why/"), { waitUntil: "domcontentloaded" });
  await page.evaluate(() => document.fonts.ready);
  const figure = page.locator("[data-trace-episode]");
  const steps = figure.locator(".trace-episode__timeline button");
  const play = figure.locator(".trace-episode__play");
  const checkStep = async (index, phrase) => {
    assert.equal(await figure.getAttribute("data-step"), String(index));
    assert.equal(await steps.nth(index).getAttribute("aria-pressed"), "true");
    assert.match(await figure.locator('.trace-episode__notes [aria-hidden="false"]').innerText(), phrase);
    assert(await figure.evaluate((el) => el.scrollWidth <= el.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1));
  };

  await steps.first().focus();
  await checkStep(0, /on screen/);
  await page.keyboard.press("ArrowRight");
  await checkStep(1, /I wanted the round shade/);
  assert(await steps.nth(1).evaluate((el) => el === document.activeElement));
  await page.keyboard.press("End");
  await checkStep(2, /hold the shape steady/);
  await page.keyboard.press("Home");
  await checkStep(0, /on screen/);
  for (const [value, answer, test] of [
    ["finish", /I wanted to keep the green/, /hold the color steady/],
    ["skip", /skipped/, /missing reason as unknown/],
    ["shape", /I wanted the round shade/, /hold the shape steady/],
  ]) {
    await page.locator('.trace-lamp input[value="' + value + '"]').check();
    await checkStep(1, answer);
    await steps.last().click();
    await checkStep(2, test);
    assert.equal(await figure.locator(".te-lock").isVisible(), value !== "skip");
  }

  if (reducedMotion === "reduce") {
    assert(await play.isHidden());
    assert.equal(await figure.evaluate((el) => el.getAnimations({ subtree: true }).length), 0);
  } else {
    await play.click();
    await checkStep(0, /on screen/);
    await play.click();
    assert.equal(await play.getAttribute("aria-label"), "Resume the steps");
    await play.click();
    for (const index of [1, 2]) {
      await play.locator("circle").evaluate((el) => el.getAnimations()[0].finish());
      await page.waitForFunction((step) => document.querySelector("[data-trace-episode]").dataset.step === String(step), index);
    }
    await checkStep(2, /hold the shape steady/);
    assert.equal(await play.getAttribute("aria-label"), "Replay the three steps");
    await play.click();
    await page.evaluate(() => (document.documentElement.dataset.motion = "paused"));
    assert(await play.isHidden());
    assert.equal(await figure.getAttribute("data-playing"), null);
  }
  assert.deepEqual(errors, []);
  await page.close();
  console.log("Trace episode passed", width, mode, reducedMotion);
}

async function checkWithoutScripts(browser) {
  const page = await browser.newPage({ viewport: { width: 390, height: 1000 }, javaScriptEnabled: false, hasTouch: true });
  await page.goto(publicRouteUrl("/projects/what-happened-and-why/"), { waitUntil: "domcontentloaded" });
  const lamp = page.locator(".trace-lamp");
  const figure = page.locator("[data-trace-episode]");
  assert(await figure.locator(".trace-episode__timeline").isHidden());
  assert(await figure.locator(".trace-episode__play").isHidden());
  for (const [answer, result, question] of [
    ["I wanted the round shade", "Round and copper", "hold the shape steady"],
    ["I wanted to keep the green", "Flared and green", "hold the color steady"],
    ["Skip the question", "Round and green", "asking too often"],
  ]) {
    await lamp.getByText(answer, { exact: true }).tap();
    assert((await lamp.getByRole("status").innerText()).startsWith(result));
    assert((await figure.locator(".trace-episode__notes").innerText()).includes(question));
  }
  await page.close();
  console.log("Lamp choices and episode notes passed without scripts");
}

(async () => {
  const browser = await chromium.launch();
  try {
    await check(browser, 1440, "noon", "no-preference");
    await check(browser, 360, "evening", "reduce");
    await checkWithoutScripts(browser);
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
