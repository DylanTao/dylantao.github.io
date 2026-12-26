const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const out = path.resolve(process.argv[2] || ".jekyll-cache/visual-qa/one-turn/check");
fs.mkdirSync(out, { recursive: true });

const base = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080";

(async () => {
  const b = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const page = await b.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1, timezoneId: "America/Los_Angeles" });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.addInitScript(() => localStorage.setItem("coastal-home-visited", "1"));
    await page.clock.setFixedTime(new Date("2026-12-08T07:28:00Z"));
    await page.route(/\/livereload\.js/, (r) => r.fulfill({ body: "", contentType: "text/javascript" }));
    await page.goto(base + "/?cinematic=live&look=realistic&sound=0", { waitUntil: "load" });
    const scene = page.locator("[data-home-desk-scene]");
    await page.locator('[data-home-desk-mode="3d"]').click();
    await scene.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 180000 });
    await page.waitForTimeout(1800);
    await page.locator("[data-theme-toggle]:visible").first().click();
    const slider = page.locator("[data-theme-menu]:visible").first().getByRole("slider", { name: "Style" });
    await slider.focus();
    console.log(
      "ready",
      page.url(),
      await slider.getAttribute("aria-valuetext"),
      await scene.getAttribute("data-drawing"),
      await scene.boundingBox()
    );
    await page.evaluate(() => {
      const e = document.querySelector("[data-home-desk-scene]"),
        root = document.documentElement;
      window.list = [];
      const log = (window.log = (k) =>
        window.list.push([
          Math.round(performance.now()),
          k,
          root.dataset.artStyle,
          e.dataset.drawing,
          document.querySelector(".home-world-dissolve")?.style.display,
        ]));
      window.addEventListener("siteArtChange", () => log("art"));
      new MutationObserver(() => log("house")).observe(e, { attributes: true, attributeFilter: ["data-drawing"] });
      const original = document.startViewTransition.bind(document);
      document.startViewTransition = (fn) => {
        log("start");
        const t = original(() => {
          log("update");
          return fn();
        });
        t.ready.then(
          () => log("ready"),
          () => log("skip")
        );
        t.finished.then(() => log("end"));
        return t;
      };
      const play = Element.prototype.animate;
      Element.prototype.animate = function (...a) {
        const t = play.apply(this, a);
        if (this.classList.contains("home-world-dissolve")) {
          log("fade");
          t.finished.then(
            () => log("faded"),
            () => log("cancel")
          );
        }
        return t;
      };
    });
    async function trace(look, n) {
      await page.evaluate(() => {
        list.length = 0;
        log("begin");
      });
      for (let i = 0; i < Math.abs(n); i++) await page.keyboard.press(n > 0 ? "ArrowRight" : "ArrowLeft");
      await page.waitForFunction(
        (id) => document.querySelector("[data-home-desk-scene]").dataset.drawing === id && document.documentElement.dataset.artStyle === id,
        look,
        { timeout: 60000 }
      );
      await page.waitForTimeout(1750);
      const samples = await page.evaluate(() => {
        log("after");
        return list.map(([ms, ...a]) => [ms - list[0][0], ...a]);
      });
      fs.writeFileSync(path.join(out, look + ".json"), JSON.stringify(samples));
      console.log(look, JSON.stringify(samples));
      await page.screenshot({ path: path.join(out, look + ".png") });
      if (process.argv[3] !== "before") {
        assert.equal(samples.filter((s) => s[1] === "art").length, 1);
        assert.equal(samples.filter((s) => s[1] === "ready").length, 1);
        assert.equal(samples.filter((s) => s[1] === "fade").length, 0);
        assert.equal(samples.at(-1)[4], "none");
      }
    }
    for (const [look, n] of [
      ["cosmic", 1],
      ["field-guide", 1],
      ["pencil", 1],
      ["paint", 1],
      ["thermal", 1],
      ["silkscreen", 1],
      ["realistic", -6],
    ]) {
      await trace(look, n);
      await page.keyboard.press("Escape");
      for (const width of [1440, 390]) {
        if (page.viewportSize().width !== width) await page.setViewportSize({ width, height: 1000 });
        await scene.scrollIntoViewIfNeeded();
        await page.waitForTimeout(600);
        const rect = await scene.boundingBox(),
          clip = { x: Math.max(0, rect.x - 8), y: rect.y - 8, width: Math.min(width, rect.width + 16), height: rect.height + 16 };
        await page.screenshot({ path: path.join(out, look + "-" + width + ".png"), clip });
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      }
      await page.setViewportSize({ width: 1440, height: 1000 });
      await scene.scrollIntoViewIfNeeded();
      await page.waitForTimeout(500);
      await page.locator("[data-theme-toggle]:visible").first().click();
      await slider.focus();
    }
    await page.keyboard.press("Escape");

    console.log(errors);
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
