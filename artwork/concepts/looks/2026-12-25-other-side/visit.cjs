const { chromium } = require("playwright"),
  fs = require("fs"),
  path = require("path");
// Run against the local Docker site. The injected reader is confined to the test page.
const assert = require("node:assert/strict");
const dir = process.argv[2] || ".jekyll-cache/visual-qa/other-side";
fs.mkdirSync(dir, { recursive: true });
async function run(browser, variant, width, route, still = false) {
  const page = await browser.newPage({
    viewport: { width, height: 900 },
    reducedMotion: still ? "reduce" : "no-preference",
    colorScheme: still ? "light" : "dark",
  });
  const issues = [];
  let seen = false;
  try {
    await page.route("**/*livereload*", (route) => route.abort());

    page.on("pageerror", (e) => issues.push(e.message));
    await page.addInitScript((mode) => {
      if (mode === "light") localStorage.setItem("theme", "noon");
      localStorage.setItem("duh-glass", JSON.stringify({ day: Math.floor(Date.now() / 86400000), count: 4, waiting: true }));
    }, variant);
    await page.route(/\/assets\/js\/companion\/duh-(page|life|acts)\.mjs/, async (intercept) => {
      const url = new URL(intercept.request().url());
      let body = fs.readFileSync("." + url.pathname, "utf8");
      if (url.pathname.endsWith("duh-page.mjs") && variant !== "automation") {
        body = body.replace(/if \(portrait && !navigator\.webdriver .*?\) \{/, "if (portrait) {");
        body = body.replace("const claim = glassDue;", 'el.dataset.attempted = "true";const claim = glassDue;');
      }
      await intercept.fulfill({ contentType: "text/javascript", body });
    });
    await page.goto("http://127.0.0.1:8080" + route, { waitUntil: "domcontentloaded" });
    const el = page.locator(".duh-companion");
    await el.waitFor({ timeout: 12000 });
    const peek = async () =>
      await el.evaluate((n) => {
        const { x, y, life, act, actTime, form, time, state, reduced, pose, arrived, paused } = n.getDuhEvidence();
        return {
          x,
          y,
          form,
          state,
          arrived,
          reduced,
          paused,
          life: life.state,
          act,
          t: Math.round(actTime * 100) / 100,
          time: Math.round(time * 10) / 10,
          pose,
          attempted: n.dataset.attempted,
          ticket: localStorage.getItem("duh-glass"),
          paw: !!n.querySelector(".duh-glass"),
        };
      });
    for (let step = 0; step < 42; step++) {
      await page.waitForTimeout(500);
      const e = await peek();
      if (step % 10 === 0) console.log(variant, e.state, e.time);
      if (e.paw) {
        seen = true;
        const check = await page.locator(".duh-glass").evaluate((node) => {
          const box = node.getBoundingClientRect();
          const button = node.parentElement.querySelector("button");
          return {
            inBounds: box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight,
            clickThrough: getComputedStyle(node).pointerEvents === "none",
            hidden: node.getAttribute("aria-hidden"),
            focusable: node.tabIndex >= 0,
            control: button.tabIndex,
          };
        });
        assert.deepEqual(check, { inBounds: true, clickThrough: true, hidden: "true", focusable: false, control: 0 });
        assert.equal(e.act, still ? null : "glass-hello");
        const clip = {
          x: Math.round(Math.min(width - 212, Math.max(0, e.x - 106))),
          y: Math.round(Math.min(900 - 142, Math.max(0, e.y - 71))),
          width: 212,
          height: 142,
        };
        for (const t of still ? [0] : [0.45, 1.46, 2.05]) {
          await page.waitForFunction((t) => document.querySelector(".duh-companion").getDuhEvidence().actTime >= t, t, { timeout: 3500 });
          await page.screenshot({ clip, path: path.join(dir, variant + "-" + t + ".png") });
        }
        if (variant === "cancel") await page.mouse.wheel(0, 130);
        await page.waitForTimeout(variant === "cancel" ? 160 : 3800);
        if (variant === "cancel") assert.ok(await page.evaluate(() => scrollY > 0));
        break;
      } else if (e.attempted || (variant === "automation" && step > 25)) break;
    }
    const last = await peek();
    assert.equal(seen, !["phone", "automation"].includes(variant), variant);
    assert.equal(last.paw, false);
    assert.equal(JSON.parse(last.ticket).waiting, !seen);
    assert.notEqual(last.act, "glass-hello");
    assert.deepEqual(issues, []);
    console.log(variant, "pass");
  } catch (error) {
    console.error(variant, error, issues);
    process.exitCode = 1;
  } finally {
    await page.close();
  }
}
(async () => {
  const browser = await chromium.launch();
  try {
    const cases = [
      ["moving", 1440, "/"],
      ["light", 1280, "/roadmap/"],
      ["print", 1280, "/roadmap/", true],
      ["cancel", 1440, "/publications/"],
      ["phone", 390, "/", true],
      ["automation", 1280, "/roadmap/"],
    ];
    await Promise.all(cases.filter(([name]) => !process.argv[3] || process.argv[3].includes(name)).map((args) => run(browser, ...args)));
  } finally {
    await browser.close();
  }
})();
