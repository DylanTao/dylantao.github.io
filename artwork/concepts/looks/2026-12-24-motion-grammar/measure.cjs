// Run from the site root. Supply a directory with main.css and finishes.css to review a branch over the Docker site.
const assert = require("node:assert/strict");
const { chromium, devices } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path");
const { preparePage, collectRuntimeErrors } = require(path.resolve("test/visual/helpers"));
const dir = path.resolve(".jekyll-cache/visual-qa/motion"),
  tag = process.argv[2] || "before",
  override = process.argv[3];
fs.mkdirSync(dir, { recursive: true });
(async () => {
  const browser = await chromium.launch();
  try {
    const rows = [];
    for (const phone of process.argv[4] ? [false, true] : [false]) {
      const p = await browser.newPage(
        phone ? { ...devices["Pixel 5"], viewport: { width: 390, height: 1000 }, deviceScaleFactor: 1 } : { viewport: { width: 1440, height: 1000 } }
      );
      const errors = collectRuntimeErrors(p);
      await preparePage(p, phone ? "dark" : "light");
      if (override)
        for (const entry of ["main", "finishes"])
          await p.route("**/assets/css/" + entry + ".css*", (r) =>
            r.fulfill({ path: path.resolve(override, entry + ".css"), contentType: "text/css" })
          );
      await p.goto("http://127.0.0.1:8080/publications/", { waitUntil: "load" });
      await p.waitForSelector(".site-reveal", { state: "attached" });
      const t = p.locator(".theme-toggle").first();
      const bounds = await t.boundingBox();
      const controls = async () =>
        p.evaluate(() => {
          const host = document.querySelector(".theme-toggle"),
            normal = getComputedStyle(host),
            layer = getComputedStyle(host, "::before");
          const next = document.querySelector(".site-reveal:not(.site-visible)") || document.querySelector(".site-reveal");
          const s = getComputedStyle(next),
            root = getComputedStyle(document.documentElement);
          return {
            scroll: root.scrollBehavior,
            entry: s.transform,
            entryMs: s.transitionDuration,
            entryOpacity: s.opacity,
            hover: layer.transitionDuration,
            press: layer.transform,
            host: normal.transform,
            hostMs: normal.transitionDuration,
            overflow: document.body.scrollWidth > innerWidth,
          };
        });
      for (const look of process.argv[4] ? ["realistic", "cosmic", "field-guide", "pencil", "paint", "thermal", "silkscreen"] : ["realistic"]) {
        await p.evaluate((look) => (document.documentElement.dataset.artStyle = look), look);
        for (const reduce of [false, true]) {
          await p.emulateMedia({ reducedMotion: reduce ? "reduce" : "no-preference" });
          await p.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
          await p.waitForTimeout(200);
          const idle = await controls();
          await p.mouse.down();
          if (look === "realistic" && !phone && !reduce) {
            await p.evaluate(() =>
              document
                .querySelector(".theme-toggle")
                .getAnimations({ subtree: true })
                .forEach((a) => (a.playbackRate = 0.1))
            );
            await p.waitForTimeout(375);
            await p.screenshot({ path: path.join(dir, tag + ".png"), clip: { x: bounds.x - 115, y: 0, width: 178, height: 70 } });
            await p.evaluate(() =>
              document
                .querySelector(".theme-toggle")
                .getAnimations({ subtree: true })
                .forEach((a) => a.finish())
            );
          }
          await p.waitForTimeout(170);
          const pressed = await controls();
          await p.mouse.move(20, 120);
          await p.mouse.up();
          const data = { look, phone, reduce, idle, pressed };
          rows.push(data);
          if (process.argv[4]) {
            assert.equal(pressed.overflow, false);
            assert.equal(pressed.host, "none");
            assert.equal(pressed.entryOpacity, "1");
            assert.equal(pressed.entryMs, reduce ? "0s" : look === "silkscreen" ? "0.42s" : "0.76s");
            assert.equal(pressed.scroll, reduce ? "auto" : "smooth");
            assert.equal(pressed.hover, reduce ? "0.12s" : "0.18s, 0.1s");
            assert.equal(pressed.press, reduce ? "none" : look === "silkscreen" ? "matrix(1, 0, 0, 1, 0, 0)" : "matrix(0.96, 0, 0, 0.96, 0, 0)");
          }
          if (look === "realistic") console.log(JSON.stringify(data));
        }
      }
      if (process.argv[4]) {
        await p.emulateMedia({ reducedMotion: "no-preference" });
        const sample = await p.evaluate(async () => {
          const el = Array.from(document.querySelectorAll(".site-reveal:not(.site-visible)")).find(
            (el) => getComputedStyle(el).opacity === "1" && el.getBoundingClientRect().height > 0
          );
          if (!el) return null;
          await new Promise((resolve) => setTimeout(resolve, 500));
          el.scrollIntoView({ behavior: "instant", block: "center" });
          for (let i = 0; i < 90 && !el.classList.contains("site-visible"); i++) await new Promise(requestAnimationFrame);
          const start = getComputedStyle(el).transform;
          await new Promise((resolve) => setTimeout(resolve, 1150));
          return { start, end: getComputedStyle(el).transform, ready: el.classList.contains("site-revealed"), opacity: getComputedStyle(el).opacity };
        });
        console.log("scroll", phone, sample);
        assert.equal(sample?.ready, true);
      }
      console.log("errors", errors);
      if (errors.length) throw Error(errors.join("\n"));
      await p.close();
    }
    fs.writeFileSync(path.join(dir, tag + ".json"), JSON.stringify(rows, null, 2));
  } finally {
    await browser.close();
  }
})();
