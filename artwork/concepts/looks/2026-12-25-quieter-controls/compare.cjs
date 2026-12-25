// Run this from the checkout root with Docker already serving the site.
const fs = require("node:fs"),
  path = require("node:path");
const { execFileSync } = require("node:child_process");
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const origin = process.env.QUIET_BASE || "http://127.0.0.1:8080";
const out = process.argv[2] || ".jekyll-cache/visual-qa/quiet";
fs.mkdirSync(out, { recursive: true });
const first = "ffaf45425";
async function visit(browser, width, version) {
  const context = await browser.newContext({ viewport: { width, height: 1000 }, timezoneId: "America/Los_Angeles", serviceWorkers: "block" });
  const errors = [],
    requests = [],
    modules = new Set(),
    result = { version, width };
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(6500);
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/*", (route) => {
      const { origin: host, pathname } = new URL(route.request().url());
      if (host !== origin) return route.abort();
      if (pathname.endsWith("/livereload.js")) return route.fulfill({ contentType: "text/javascript", body: "" });
      if (pathname.startsWith("/assets/audio/")) requests.push(pathname);
      if (/^\/assets\/js\/(site-sound|sound\/[\w-]+)\.mjs$/.test(pathname)) {
        const file = pathname.slice(1);
        modules.add(file);
        return route.fulfill({
          contentType: "text/javascript",
          body: version === "before" ? execFileSync("git", ["show", first + ":" + file]) : fs.readFileSync(file),
        });
      }
      return route.continue();
    });
    await page.addInitScript(() => {
      const sources = AudioBufferSourceNode.prototype;
      const start = sources.start;
      window.starts = 0;
      sources.start = function (...args) {
        window.starts++;
        return start.apply(this, args);
      };
    });
    const sample = async (label) => {
      await page.waitForTimeout(130);
      const e = await page.evaluate(() => {
        const { musicOn, effectsOn, gestures, context, volume, coastal } = window.siteSound.evidence();
        return {
          musicOn,
          effectsOn,
          context,
          volume,
          playedSources: window.starts,
          latches: gestures?.cues.latch ?? 0,
          steps: gestures?.cues.detent ?? 0,
          select: coastal?.cues?.select ?? 0,
        };
      });
      result[label] = e;
      return e;
    };
    await page.goto(origin + "/cv/", { waitUntil: "load" });
    const toggle = page.locator("[data-theme-toggle]:visible").first();
    const panel = page.locator("[data-theme-menu]:visible").first();
    const style = panel.getByRole("slider", { name: "Style" });
    const player = panel.locator("[data-sound-toggle]");
    const fx = panel.locator("[data-effects-toggle]");
    await toggle.click();
    await page.waitForFunction(() => window.siteSound.evidence().gestures);
    for (let i = 0; i < 4; i++) {
      await toggle.click();
      await page.waitForTimeout(125);
    }
    const pause = panel.locator("[data-motion-toggle]");
    await pause.click();
    await page.waitForTimeout(120);
    await pause.click();
    const general = await sample("general");
    assert.equal(general.musicOn, false);
    assert.ok(general.effectsOn);
    assert.equal(requests.length, 0);
    if (version === "after") {
      assert.equal(general.latches, 0);
      assert.equal(general.playedSources, 0);
    }
    await style.focus();
    for (const key of ["ArrowRight", "ArrowRight", "ArrowRight", "ArrowLeft", "ArrowLeft", "ArrowLeft"]) {
      await page.keyboard.press(key);
      await page.waitForTimeout(90);
    }
    const burst = await sample("burst");
    if (version === "after") assert.equal(burst.steps, 1);
    await page.waitForTimeout(450);
    await style.press("ArrowRight");
    const next = await sample("fresh");
    if (version === "after") assert.equal(next.steps, 2);
    await page.waitForTimeout(510);
    await style.press("Home");
    await page.waitForFunction(() => document.documentElement.dataset.artStyle === "realistic");
    await page.waitForTimeout(500);
    assert.equal(requests.length, 0);
    await player.click();
    await page.waitForFunction(() => window.siteSound.evidence().coastal?.theme === "realistic");
    const music = await sample("music");
    await style.press("ArrowRight");
    const playing = await sample("musicalStep");
    assert.equal(playing.steps, music.steps);
    assert.equal(playing.musicOn, true);
    await fx.click();
    const muted = await sample("effectsOff");
    assert.equal(muted.musicOn, true);
    assert.equal(muted.effectsOn, false);
    await player.click();
    await page.waitForFunction(() => window.siteSound.evidence().context === "suspended");
    await style.press("Home");
    const off = await sample("bothOff");
    assert.equal(off.musicOn, false);
    assert.equal(off.steps, music.steps);
    await page.keyboard.press("Escape");
    await page.reload({ waitUntil: "load" });
    await toggle.click();
    const later = await sample("reloaded");
    assert.equal(later.effectsOn, false);
    assert.equal(later.context, null);
    await fx.click();
    await page.waitForFunction(() => window.siteSound.evidence().context === "running");
    const active = await sample("effectsBack");
    assert.equal(active.effectsOn, true);
    assert.equal(active.musicOn, false);
    assert.equal(active.playedSources, 0);
    await page.screenshot({ path: path.join(out, version + "-" + width + ".png") });
    assert.deepEqual(errors, []);
    assert.equal(modules.has("assets/js/sound/gesture-foley.mjs"), true);
    result.recordings = requests;
    fs.writeFileSync(path.join(out, version + "-" + width + ".json"), JSON.stringify(result, null, 2));
    console.log(
      version,
      width,
      "clicks",
      general.latches,
      "buffer starts",
      general.playedSources,
      "steps",
      burst.steps,
      "next",
      next.steps,
      "music",
      music.musicOn,
      "fx",
      muted.effectsOn
    );
  } finally {
    await context.close();
  }
}
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const width of [1440, 390]) for (const version of ["before", "after"]) await visit(browser, width, version);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
