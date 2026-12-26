// Run against an existing preview with NO_WEBSERVER=1 and VISUAL_BASE_URL set.
const assert = require("node:assert/strict");
const { chromium, webkit } = require("playwright");
const { preparePage, collectRuntimeErrors } = require("./helpers");
const { publicRouteUrl } = require("./public-routes");

async function check(browser, width, mode, reducedMotion, javaScriptEnabled = true) {
  const phone = width < 760;
  const page = await browser.newPage({
    viewport: { width, height: phone ? 740 : 1000 },
    reducedMotion,
    hasTouch: phone,
    javaScriptEnabled,
  });
  page.setDefaultTimeout(6500);
  await preparePage(page, mode);
  const errors = collectRuntimeErrors(page);
  await page.goto(publicRouteUrl("/projects/what-happened-and-why/"), { waitUntil: "domcontentloaded" });
  await page.evaluate(() => document.fonts.ready);

  const example = page.locator("[data-trace-episode]");
  const history = example.locator(".trace-episode__history ol");
  const lamp = example.locator(".trace-lamp");
  const notes = example.getByRole("status");
  const replay = example.locator(".trace-episode__replay");
  const controls = example.locator("fieldset");
  const historyText = await history.innerText();
  assert.deepEqual(await history.locator("li").allInnerTexts(), ["Original", "Variation", "Undo"]);
  assert(
    await page
      .locator(".trace-joint")
      .getByRole("img", { name: /misaligned holes/ })
      .isVisible()
  );
  const align = page.getByRole("checkbox", { name: "Align the holes" });
  const joint = page.locator(".trace-joint");
  const distance = () =>
    joint.evaluate((node) => {
      const center = (el) => {
        const bounds = el.getBoundingClientRect();
        return bounds.left + bounds.width / 2;
      };
      return Math.abs(center(node.querySelector(".trace-joint__match")) - center(node.querySelector("svg > ellipse")));
    });
  assert((await distance()) > 30);
  if (phone) await align.tap();
  else await align.press("Space");
  assert(await align.isChecked());
  if (reducedMotion === "reduce")
    assert.equal(await joint.locator(".trace-joint__slide").evaluate((el) => getComputedStyle(el).transitionDuration), "0s");
  const settle = () =>
    joint.evaluate(async (el) => {
      await Promise.all(el.getAnimations({ subtree: true }).map((animation) => animation.finished));
    });
  await settle();
  assert((await distance()) < 1, "the two holes share the same axis after alignment");
  assert.match(await joint.locator("#joint-result").innerText(), /second edit/);
  await align.uncheck();
  await settle();
  assert((await distance()) > 30);
  await controls.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));

  for (const [value, result, question] of [
    ["finish", "Flared and green", "locking the color"],
    ["skip", "Round and green", "reason is unknown"],
    ["shape", "Round and copper", "locking the shape"],
  ]) {
    const input = controls.locator('input[value="' + value + '"]');
    if (phone) await input.tap();
    else await input.check();
    assert(await input.isChecked());
    assert.equal(await history.innerText(), historyText);
    assert.equal(await lamp.locator("svg use:visible").count(), 1);
    assert.equal(await lamp.locator("figcaption span:visible").count(), 1);
    assert((await lamp.locator("figcaption").innerText()).startsWith(result));
    assert((await notes.innerText()).includes(question));
    assert(await example.evaluate((el) => el.scrollWidth <= el.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1));
    if (phone && javaScriptEnabled) {
      const drawing = await lamp.boundingBox();
      const fields = await controls.boundingBox();
      assert(drawing.y > 60 && fields.y + fields.height <= page.viewportSize().height + 1, "lamp and choices stay visible after tapping");
    }
  }

  if (reducedMotion === "reduce" || !javaScriptEnabled) {
    assert(await replay.isHidden());
    if (reducedMotion === "reduce") assert.equal(await example.evaluate((el) => el.getAnimations({ subtree: true }).length), 0);
  } else {
    const start = async () => {
      await replay.click();
      assert.equal(await replay.innerText(), "Stop replay");
      assert.equal(await example.getAttribute("data-frame"), "original");
    };
    const checkRestored = async () => {
      assert.equal(await replay.locator("span").textContent(), "Replay edit");
      assert.equal(await example.getAttribute("data-frame"), null);
      assert.equal(await lamp.locator("svg use:visible").count(), 1);
    };
    await start();
    await page.keyboard.press("Escape");
    await checkRestored();
    await start();
    await replay.click();
    await checkRestored();
    await start();
    await controls.locator('[value="finish"]').check();
    await checkRestored();
    assert((await notes.innerText()).includes("locking the color"));
    await start();
    for (const [step, shade, words] of [
      ["original", "skip", "round green lamp"],
      ["variation", "variation", "both the shape and the color"],
      ["undo", "skip", "unknown"],
    ]) {
      await page.locator('[data-trace-episode][data-frame="' + step + '"]').waitFor();
      assert.equal(await lamp.locator("svg use:visible").count(), 1);
      assert(await lamp.locator("svg .tr-" + shade).isVisible());
      assert((await lamp.locator("figcaption").innerText()).includes(words));
    }
    await page.locator("[data-trace-episode][data-frame]").waitFor({ state: "detached" });
    await checkRestored();
    assert(await lamp.locator("svg .tr-finish").isVisible());
    await start();
    await page.evaluate(() => (document.documentElement.dataset.motion = "paused"));
    assert(await replay.isHidden());
    await checkRestored();
  }
  assert.deepEqual(errors, []);
  await page.close();
  console.log("Trace episode passed", width, mode, reducedMotion, { javaScriptEnabled });
}

(async () => {
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch();
    try {
      if (engine === chromium) {
        await check(browser, 1440, "noon", "no-preference");
        await check(browser, 390, "evening", "reduce", false);
      }
      await check(browser, 360, "evening", "reduce");
    } finally {
      await browser.close();
    }
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
