const { chromium } = require("playwright");
const fs = require("node:fs/promises"),
  path = require("node:path"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ channel: "chromium" });
  try {
    const out = process.env.OUT;
    await fs.mkdir(out, { recursive: true });
    const page = await browser.newPage({ timezoneId: "America/Los_Angeles", reducedMotion: "reduce", viewport: { width: 1440, height: 1000 } });
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    await page.route(/\/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "application/javascript" }));
    const root = page.locator("html"),
      toggle = page.locator("#theme-toggle"),
      now = page.locator("#theme-menu [data-sun-now]");
    const arc = page.locator(".paper-constellation-lines");
    const at = async (time) => {
      await page.clock.setFixedTime(new Date("2026-10-19T" + time + ":00-07:00"));
      await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    };
    async function capture(name) {
      if (!(await arc.isVisible())) await page.locator('[data-publication-view-button="constellation"]').click();
      await arc.scrollIntoViewIfNeeded();
      await page.mouse.move(8, 135);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(650);
      const state = await page.evaluate(() => ({
        mode: document.documentElement.dataset.themeMode,
        theme: document.documentElement.dataset.theme,
        clock: determineDefaultThemeMode(),
        stored: sessionStorage.theme ?? null,
        manual: sessionStorage["theme-manual"] ?? null,
        now: document.querySelector("#theme-menu [data-sun-now]").getAttribute("aria-pressed"),
        overflow: document.documentElement.scrollWidth - innerWidth,
      }));
      console.log(name, JSON.stringify(state));
      await page.screenshot({ path: path.join(out, name + ".png") });
      return state;
    }
    await at("18:22");
    await page.goto(process.env.ARC_URL || "http://127.0.0.1:8080/publications/", { waitUntil: "domcontentloaded" });
    await toggle.click();
    await page.locator('#theme-menu [data-theme-mode-option="noon"]').click();
    if (!(await now.isVisible())) await toggle.click();
    await now.click();
    await page.keyboard.press("Escape");
    const first = await capture("afternoon");
    assert.equal(first.mode, "afternoon");
    await at("18:23");
    const last = await capture("evening");
    assert.equal(last.mode, process.argv.includes("before") ? "afternoon" : "evening");
    if (!process.argv.includes("before")) {
      await page.reload({ waitUntil: "domcontentloaded" });
      assert.equal(await root.getAttribute("data-theme-mode"), "evening");
      for (const [time, mode] of [
        ["08:30", "morning"],
        ["12:30", "noon"],
      ]) {
        await at(time);
        const result = await capture(mode);
        assert.equal(result.mode, mode);
        assert.equal(result.overflow, 0);
      }
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
