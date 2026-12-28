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
  assert.deepEqual(means, ["0.903", "0.863", "0.916", "0.964", "3.54", "4.09"]);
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
async function checkFinding(page) {
  const choices = page.locator(".dw-results__pick:checked");
  const selected = () => choices.evaluateAll((nodes) => nodes.map((input) => input.id));
  if (await page.evaluate(() => matchMedia("(hover: hover)").matches)) {
    await page.locator("#chair-p40").click();
    await page.locator("#chair-p48").hover();
    await page.locator("#dw-phrase-48 .dw-results__id").click({ timeout: 4000 });
    await page.waitForURL("**/#chair-p48");
    assert.deepEqual(await selected(), ["dw-chair-21", "dw-chair-48"]);
  }
  await page.locator('#boundaries-heading a[href="#chair-p42"]').click();
  await page.waitForURL("**/#chair-p42");
  assert.deepEqual(await selected(), ["dw-chair-21", "dw-chair-42"]);
  await page.locator(".dw-results__return").click();
  await page.waitForURL("**/#conclusion");
  await page.goBack();
  await page.waitForURL("**/#chair-p42");
  assert.deepEqual(await selected(), ["dw-chair-21", "dw-chair-42"]);
  await page.goto(page.url().split("#")[0] + "#chair-p44");
  await page.reload();
  await page.waitForFunction(() => {
    const chair = document.getElementById("chair-p44");
    const b = chair.getBoundingClientRect();
    return chair.control.checked && b.top >= 60 && b.bottom < innerHeight;
  });
  assert.ok(await page.locator("#dw-phrase-44").isVisible());
  assert.ok(await page.locator(".dw-results__return").isHidden());
}

async function checkInterface(page) {
  const guide = page.locator(".dw-inspect");
  const buttons = guide.getByRole("button");
  const image = page.locator(".paper-interface figure img");
  await guide.scrollIntoViewIfNeeded();
  await image.evaluate((img) => img.decode());
  const tiles = () => page.evaluate(() => performance.getEntriesByType("resource").filter((r) => /\/designweaver\/interface-/.test(r.name)).length);
  assert.equal(await tiles(), 0);
  const fail = page.viewportSize().width === 330;
  if (fail) await page.route("**/designweaver/interface-*.webp", (route) => route.abort());
  const width = (await image.boundingBox()).width;
  for (const index of [1, 2, 3]) {
    const url = "**/designweaver/interface-" + (await buttons.nth(index).getAttribute("data-tile")) + ".webp";
    const response = fail ? null : page.waitForResponse(url);
    if (await page.evaluate(() => navigator.maxTouchPoints > 0)) await buttons.nth(index).tap();
    else await buttons.nth(index).press("Enter");
    if (response) {
      const tile = await response;
      assert.ok(tile.ok());
      await tile.finished();
      assert.equal(await tiles(), index);
    }
    assert.equal(await buttons.nth(index).getAttribute("aria-pressed"), "true");
    assert.equal(await guide.locator("p:visible").count(), 1);
    assert.equal((await image.boundingBox()).width, width);
    assert.ok(
      await guide.locator("canvas").evaluate((c) => {
        const data = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
        return data.some((v, i) => i % 4 === 0 && v < 100 && data[i + 3] > 0);
      })
    );
  }
  await buttons.last().press("Escape");
  assert.ok(await page.locator(".dw-inspect__outline").isHidden());
  assert.ok(await buttons.first().evaluate((el) => document.activeElement === el));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
}

async function checkWithoutScripts(browser, base) {
  const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 390, height: 900 } });
  await page.goto(base.replace(/\/$/, "") + "/projects/designweaver/#chair-p44");
  assert.ok(await page.locator(".dw-inspect").isHidden());
  assert.ok(await page.locator(".paper-interface figure img").isVisible());
  for (const id of [44, 21]) {
    await page.goto(page.url().split("#")[0] + "#chair-p" + id);
    const chair = page.locator("#chair-p" + id);
    assert.equal(await chair.locator(".dw-results__crop").evaluate((el) => getComputedStyle(el).outlineStyle), "dashed");
    await chair.click();
    assert.ok(await page.locator("#dw-phrase-" + id).isVisible());
  }
  await page.close();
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
        await checkFinding(page);
        await checkInterface(page);
        assert.deepEqual(errors, []);
        console.log("DesignWeaver results passed at", width);
        await page.close();
      }
      await checkWithoutScripts(browser, base);
    } finally {
      await browser.close();
    }
  })().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
