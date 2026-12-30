// From the repo root, node hover.cjs http://127.0.0.1:8080/ /absolute/out
const { chromium } = require(require.resolve("playwright", { paths: [process.cwd()] }));
const assert = require("node:assert/strict"),
  path = require("node:path"),
  fs = require("node:fs");
const [base, out] = process.argv.slice(2);
const url = new URL("blog/?cinematic=live", base);
assert(["127.0.0.1", "localhost"].includes(url.hostname) && path.isAbsolute(out));
fs.mkdirSync(out);
(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: "no-preference" });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
      if (m.text().startsWith("pointer")) console.log(m.text());
    });
    await page.addInitScript(() => {
      localStorage.setItem("blog:layout", "cards");
      window.lightWrites = 0;
      document.addEventListener("pointermove", (e) =>
        console.log(
          "pointer",
          e.target.tagName,
          e.target.closest(".blog-card")?.className,
          document.documentElement.classList.contains("glass-hover"),
          e.target.closest(".blog-card")?.getAnimations().length
        )
      );
      const proto = CSSStyleDeclaration.prototype,
        original = proto.setProperty;
      proto.setProperty = function (k, ...args) {
        if (this === window.probeStyle && /^--glass-(hover|x|y)$/.test(k)) window.lightWrites++;
        return original.call(this, k, ...args);
      };
    });
    await page.goto(url.href, { waitUntil: "domcontentloaded" });
    const c = page.locator(".blog-card:visible").first();
    await c.waitFor({ timeout: 10000 });
    await page.waitForFunction(() => document.documentElement.classList.contains("glass-hover"), null, { timeout: 6000 });
    await c.evaluate((el) => {
      window.probeStyle = el.style;
      el.scrollIntoView({ block: "center", behavior: "instant" });
    });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(800);
    const rect = await c.boundingBox();
    await page.screenshot({ path: path.join(out, "page.png") });
    const mouse = (ratio) => page.mouse.move(rect.x + ratio * rect.width, rect.y + rect.height * 0.55);
    const state = () => c.evaluate((el) => ["hover", "x", "y"].map((k) => el.style.getPropertyValue("--glass-" + k)));
    const settled = async (ratio) => {
      await mouse(ratio);
      await page.waitForTimeout(120);
      await c.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished.catch(() => {}))));
      await mouse(ratio + 0.004);
      await page.waitForTimeout(100);
      console.log(
        JSON.stringify(
          await c.evaluate((el) => {
            const b = el.getBoundingClientRect();
            return [
              b.x,
              b.y,
              b.width,
              b.height,
              document.elementFromPoint(b.x + 0.23 * b.width, b.y + 0.55 * b.height)?.className,
              el.getAnimations().map((a) => a.playState),
              el.style.cssText,
            ];
          })
        )
      );
      await page.waitForFunction(
        (gx) =>
          window.probeStyle.getPropertyValue("--glass-hover") === "1.000" &&
          Math.abs(parseFloat(window.probeStyle.getPropertyValue("--glass-x")) - gx) < 2,
        ratio * 100,
        { timeout: 4000 }
      );
      await page.waitForTimeout(500);
    };
    await settled(0.23);
    const left = await state();
    await c.screenshot({ path: path.join(out, "hold.png") });
    const sample = await page.evaluate(async () => {
      window.lightWrites = 0;
      const t = performance.now();
      for (let k = 0; k < 120; k++) await new Promise((r) => requestAnimationFrame(r));
      return { ms: performance.now() - t, writes: window.lightWrites };
    });
    await mouse(0.8);
    await page.waitForTimeout(45);
    const moving = await state();
    await settled(0.8);
    const right = await state();
    await c.screenshot({ path: path.join(out, "moved.png") });
    await page.mouse.move(3, 5);
    await page.waitForFunction(() => !window.probeStyle.getPropertyValue("--glass-hover"), null, { timeout: 4000 });
    const cleared = await state();
    await c.screenshot({ path: path.join(out, "rest.png") });
    await settled(0.4);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.waitForTimeout(500);
    const reduced = await state();
    const r = { frames: 120, left, sample, moving, right, cleared, reduced, errors };
    fs.writeFileSync(path.join(out, "probe.json"), JSON.stringify(r, null, 2) + "\n");
    console.log(r);
    assert.deepEqual(errors, []);
    assert.deepEqual(cleared, ["", "", ""]);
    assert.deepEqual(reduced, cleared);
    assert.equal(sample.writes, 0);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
