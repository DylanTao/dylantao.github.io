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
      bars: chairs.map((el) => {
        const bar = el.querySelector(".dw-results__measure");
        return Math.round((75 * parseFloat(getComputedStyle(bar, "::before").width)) / width(bar));
      }),
      means: Array.from(node.querySelectorAll("tbody td"), (el) => el.innerText.trim()),
      overflow: node.scrollWidth - node.clientWidth,
    };
  });
  assert.equal(layout.images.length, 1);
  assert.equal(layout.overflow, 0);
  assert.ok(Math.min(...layout.widths) >= 44);
  assert.deepEqual(layout.bars, [19, 25, 16, 15, 27, 27, 56, 75, 29, 73]);
  assert.deepEqual(layout.labels, layout.bars);
  assert.deepEqual(layout.means, ["23.73", "0.903", "3.54", "48.22", "0.863", "4.09"]);
  const excerpts = figure.locator(".dw-results__phrase:visible");
  assert.match(await excerpts.nth(0).innerText(), /earthy green fabric/);
  assert.match(await excerpts.nth(1).innerText(), /bold accents with no legs/);
  await radios.first().focus();
  await page.keyboard.press("ArrowRight");
  assert.ok(await radios.nth(1).isChecked());
  assert.ok(await radios.nth(1).evaluate((el) => el === document.activeElement && getComputedStyle(el.nextElementSibling).outlineStyle !== "none"));
  assert.match(await excerpts.nth(0).innerText(), /ribbed cushioned back/);
  assert.ok(await radios.nth(5).isChecked());
  await figure.locator("label").nth(7).click();
  assert.match(await excerpts.nth(1).innerText(), /recycled plastic seats/);
  assert.ok(await radios.nth(1).isChecked());
  if (await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)) {
    assert.equal(await excerpts.nth(1).evaluate((el) => getComputedStyle(el).animationName), "none");
  }
}
module.exports = { checkResults };
if (require.main === module)
  (async () => {
    const base = process.argv[2] || "http://127.0.0.1:8080";
    const browser = await chromium.launch();
    try {
      for (const width of [1440, 390, 330]) {
        const page = await browser.newPage({ viewport: { width, height: 1000 }, reducedMotion: width === 330 ? "reduce" : "no-preference" });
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
