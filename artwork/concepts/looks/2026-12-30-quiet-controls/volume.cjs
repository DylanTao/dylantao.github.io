const { chromium } = require(require.resolve("playwright", { paths: [process.cwd()] }));
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const out = process.argv[2];
assert(path.isAbsolute(out));
fs.mkdirSync(out);
(async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto("http://127.0.0.1:8080/blog/", { waitUntil: "domcontentloaded" });
    await p.locator("[data-theme-toggle]:visible").first().click();
    const menu = p.locator("[data-theme-menu]:visible").first();
    await p.waitForFunction(() => !!window.siteSound);
    await p.waitForTimeout(450);
    const result = await menu.evaluate((el) => {
      const rail = el.querySelector("[data-volume-rail]"),
        slider = el.querySelector("[data-volume-slider]");
      const r = { bounds: 0, events: 0, labels: 0, play: 0 };
      const get = rail.getBoundingClientRect;
      rail.getBoundingClientRect = function () {
        r.bounds++;
        return get.call(this);
      };
      const counter = new MutationObserver(() => {});
      counter.observe(el.querySelector("[data-sound-toggle]"), { attributes: true, childList: true, subtree: true });
      window.addEventListener("siteSoundChange", () => r.events++);
      for (let i = 99; i >= 0; i--) {
        window.siteSound.setVolume(i / 100);
        if (slider.valueAsNumber === i && slider.getAttribute("aria-valuetext") === (i ? i + "%" : "Off")) r.labels++;
      }
      r.play = counter.takeRecords().length;
      counter.disconnect();
      return r;
    });
    await menu.screenshot({ path: path.join(out, "off.png") });
    await menu.locator("[data-volume-slider]").press("ArrowRight");
    result.key = await menu.locator("[data-volume-slider]").getAttribute("aria-valuetext");
    await p.evaluate(() => window.siteSound.setVolume(0.45));
    await menu.screenshot({ path: path.join(out, "medium.png") });
    result.errors = errors;
    fs.writeFileSync(path.join(out, "result.json"), JSON.stringify(result, null, 2));
    console.log(result);
    assert.equal(result.events, 100);
    assert.equal(result.labels, 100);
    assert.equal(result.bounds, 0);
    assert.equal(result.play, 0);
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
