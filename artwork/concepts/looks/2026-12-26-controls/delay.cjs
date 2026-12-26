const { chromium } = require("playwright"),
  fs = require("node:fs");
const { preparePage, collectRuntimeErrors } = require(process.cwd() + "/test/visual/helpers.js");
const url = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080";
(async () => {
  const b = await chromium.launch();
  try {
    const out = [];
    const mat = [
      ["cv", "thermal", 768],
      ["guide", "cosmic", 390],
      ["guide", "pencil", 768],
      ["guide", "cosmic", 768],
      ["home", "cosmic", 390],
      ["home", "thermal", 390],
      ["home", "paint", 390],
      ["home", "pencil", 390],
      ["guide", "paint", 390],
      ["guide", "pencil", 390],
    ];
    for (const [route, look, width] of mat) {
      const page = await b.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
      const errors = collectRuntimeErrors(page);
      await preparePage(page, "light");
      let release;
      const held = new Promise((r) => (release = r));
      const fail = [];
      await page.route(/\/fonts\/(barlow-condensed|b612-mono|shantell-sans|cabin-sketch|architects-daughter|fraunces)\//, async (r) => {
        await held;
        return r.continue();
      });
      page.on("requestfailed", (r) => fail.push([new URL(r.url()).hostname, new URL(r.url()).pathname, r.failure().errorText]));
      await page.addInitScript(() => {
        window.entries = [];
        new PerformanceObserver((l) => {
          for (const e of l.getEntries())
            if (!e.hadRecentInput) entries.push([Number(e.value.toFixed(4)), e.sources.map((s) => s.node?.className).slice(0, 3)]);
        }).observe({ type: "layout-shift", buffered: true });
      });
      await page.goto(url + { cv: "/cv/", home: "/", guide: "/blog/2026/build-your-portfolio-website/" }[route] + "?look=" + look, {
        waitUntil: "domcontentloaded",
      });
      await page.evaluate(() => document.fonts.load('400 1em "Inter"', "Aa"));
      await page.waitForTimeout(275);
      const read = () =>
        page.evaluate(() =>
          [...document.querySelectorAll("h1,.post-meta,.home-hero-copy .home-kicker,.home-actions,.post-deck")].map((e) => [
            e.offsetHeight,
            e.offsetTop,
          ])
        );
      const before = await read();
      release();
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(250);
      const after = await read();
      const item = { route, look, width, before, after, entries: await page.evaluate(() => entries), errors, fail };
      out.push(item);
      console.log(route, look, width, JSON.stringify([before, after, errors, fail.slice(0, 2)]));
      if (route === "cv") await page.screenshot({ path: __dirname + "/cv-check.png" });
      await page.close();
    }
    fs.writeFileSync(__dirname + "/" + (process.argv[2] || "delayed") + ".json", JSON.stringify(out, null, 2));
  } finally {
    await b.close();
  }
})();
