// Focused check for the rendered paper, with an existing preview.
// node test/visual/designweaver-results.cjs [http://127.0.0.1:8080]
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

async function checkResults(page) {
  const figure = page.locator(".dw-results");
  await figure.scrollIntoViewIfNeeded();
  const radios = figure.getByRole("radio");
  assert.equal(await radios.count(), 10);
  assert.equal(await figure.getByRole("radio", { checked: true }).count(), 2);
  await figure.evaluate(async (node) => {
    await Promise.all(Array.from(node.querySelectorAll("img"), (image) => image.decode()));
    await document.fonts.ready;
  });
  const layout = await figure.evaluate((node) => {
    const chairs = Array.from(node.querySelectorAll("label"));
    const width = (el) => el.getBoundingClientRect().width;
    return {
      images: [...new Set(chairs.map((el) => el.querySelector("img").currentSrc))],
      labels: chairs.map((el) => Number(el.innerText.match(/(\d+) words/)[1])),
      widths: chairs.map(width),
      words: chairs.map((el) => el.nextElementSibling.querySelector("q").textContent.trim().split(/\s+/).length),
      dots: chairs.map((el) => {
        const measure = el.querySelector(".dw-results__measure");
        const ink = getComputedStyle(measure, "::before");
        if (ink.backgroundImage === "none" || ink.clipPath === "none") return null;
        return Number(ink.getPropertyValue("--dw-lines")) * 15 + Number(ink.getPropertyValue("--dw-tail"));
      }),
      hover: matchMedia("(hover: hover)").matches,
      overflow: node.scrollWidth - node.clientWidth,
    };
  });
  assert.equal(layout.images.length, 1);
  assert.equal(layout.overflow, 0);
  assert.ok(Math.min(...layout.widths) >= 44);
  assert.deepEqual(layout.words, [19, 25, 16, 15, 27, 27, 56, 75, 29, 73]);
  assert.deepEqual(layout.labels, layout.words);
  assert.deepEqual(layout.dots, layout.words);
  const means = await page
    .locator("#dw-prompt .dw-plot__mean, #dw-image .dw-plot__mean, #dw-novelty .dw-plot__mean")
    .evaluateAll((nodes) => nodes.map((el) => el.querySelector(".sr-only").nextSibling.textContent.trim()));
  assert.deepEqual(means, ["0.916", "0.964", "0.903", "0.863", "3.54", "4.09"]);
  const labels = figure.locator("label");
  const prompts = figure.locator(".dw-results__phrase:visible q");
  assert.equal(await prompts.count(), 2);
  assert.match(await prompts.nth(0).innerText(), /^A curved back dining chair.*cushioned seat\.$/);
  assert.match(await prompts.nth(1).innerText(), /^This design features a minimalist.*bold accents with no legs\.$/);
  const secondRow = () => labels.nth(5).evaluate((el) => el.getBoundingClientRect().y + scrollY);
  const start = await secondRow();
  if (layout.hover) {
    await labels.nth(4).hover();
    assert.match(await prompts.nth(0).innerText(), /one bright blue feature\s+must have/);
    assert.ok(await radios.first().isChecked());
    if ((await figure.evaluate((el) => el.clientWidth)) > 500) assert.ok(Math.abs((await secondRow()) - start) < 1);
    await prompts.nth(0).hover();
    assert.match(await prompts.nth(0).innerText(), /one bright blue feature/);
    await page.keyboard.press("Escape");
    assert.match(await prompts.nth(0).innerText(), /earthy green fabric/);
  }
  await radios.nth(2).focus();
  assert.match(await prompts.nth(0).innerText(), /warm tone colors/);
  assert.ok(await radios.first().isChecked());
  await radios.first().focus();
  await page.keyboard.press("ArrowRight");
  assert.ok(await radios.nth(1).isChecked());
  assert.ok(await radios.nth(1).evaluate((el) => el === document.activeElement && getComputedStyle(el.nextElementSibling).outlineStyle !== "none"));
  assert.match(await prompts.nth(0).innerText(), /ribbed cushioned back/);
  assert.ok(await radios.nth(5).isChecked());
  if (layout.hover) {
    await labels.nth(7).click();
    await labels.nth(9).hover();
    assert.match(await prompts.nth(1).innerText(), /add depth and warmth to the space/);
    await page.mouse.move(0, 0);
  } else {
    await labels.nth(7).tap();
  }
  assert.ok(await radios.nth(7).isChecked());
  assert.match(await prompts.nth(1).innerText(), /recycled plastic seats.*sustainability of this design\.$/);
  assert.ok(await radios.nth(1).isChecked());
  if (await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)) {
    assert.equal(
      await labels
        .nth(7)
        .locator("img")
        .evaluate((el) => getComputedStyle(el).transitionDuration),
      "0s"
    );
  }
}
module.exports = { checkResults };
if (require.main === module)
  (async () => {
    const base = process.argv[2] || "http://127.0.0.1:8080";
    const browser = await chromium.launch();
    try {
      for (const width of [1440, 768, 390, 330]) {
        const page = await browser.newPage({
          viewport: { width, height: 1000 },
          hasTouch: width === 390,
          isMobile: width === 390,
          reducedMotion: width === 330 ? "reduce" : "no-preference",
        });
        const errors = [];
        page.on("pageerror", (error) => errors.push(error.message));
        await page.goto(base.replace(/\/$/, "") + "/projects/designweaver/");
        await checkResults(page);
        assert.deepEqual(errors, []);
        console.log("DesignWeaver results passed at", width);
        await page.close();
      }
    } finally {
      await browser.close();
    }
  })().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
