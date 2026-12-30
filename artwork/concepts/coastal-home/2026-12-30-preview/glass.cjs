const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { chromium } = require(require.resolve("playwright", { paths: [process.cwd()] }));
const dir = process.argv[2];
assert(path.isAbsolute(dir) && !dir.toLowerCase().startsWith(process.cwd().toLowerCase()));
fs.mkdirSync(dir);
(async () => {
  const b = await chromium.launch({ channel: "chromium" });
  try {
    for (const [theme, width] of [
      ["noon", 390],
      ["evening", 390],
      ["noon", 1440],
    ]) {
      const page = await b.newPage({ viewport: { width, height: 1000 }, isMobile: width < 700, hasTouch: width < 700, reducedMotion: "reduce" });
      const name = theme + width,
        errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.addInitScript((t) => {
        localStorage.setItem("theme", t);
        localStorage.setItem("site-effects", "off");
      }, theme);
      await page.goto("http://127.0.0.1:8080/blog/?look=realistic", { waitUntil: "load" });
      const comp = page.locator(".duh-companion").first(),
        panel = page.locator("[data-theme-menu]:visible").first();
      await page.waitForFunction(() => window.siteTime && document.querySelector(".duh-companion")?.duhPlace !== undefined, null, { timeout: 10000 });
      await page.evaluate(() => document.fonts.ready);
      const put = async (y) => {
        await comp.evaluate((el, y) => el.duhPlace(innerWidth - 62, y), y);
        await page.waitForTimeout(380);
      };
      await put(202);
      await page.locator("[data-theme-toggle]:visible").first().click();
      await panel.locator(".coastal-look-picture[data-shown]").last().waitFor({ state: "visible" });
      await page.waitForTimeout(480);
      const stats = { theme: await page.evaluate(() => document.documentElement.dataset.themeMode) };
      assert.equal(stats.theme, theme);
      for (const step of ["behind", "away"]) {
        if (step === "away") await comp.evaluate((el) => (el.style.visibility = "hidden"));
        const shot = async (tag) => panel.screenshot({ path: path.join(dir, name + "-" + tag + step + ".png"), animations: "disabled" });
        stats[step] = [
          await comp.boundingBox(),
          await panel.boundingBox(),
          await panel.evaluate((el) => [el.dataset.glassOver, getComputedStyle(el).getPropertyValue("--glass-strength")]),
        ];
        await shot("actual");
      }
      await page.keyboard.press("Escape");
      await panel.waitFor({ state: "hidden" });
      assert.deepEqual(errors, []);
      console.log(name, JSON.stringify(stats));
      fs.writeFileSync(path.join(dir, name + ".json"), JSON.stringify(stats, null, 2) + "\n");
      await page.close();
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
