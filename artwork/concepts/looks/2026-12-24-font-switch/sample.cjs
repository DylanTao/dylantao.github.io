// Draw the same heading before and after a slow switch. From the site root pass "before" for the served version or "after" to override the module.
const { chromium, devices } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path");
const { preparePage, collectRuntimeErrors } = require(path.resolve("test/visual/helpers"));
const out = path.resolve(".jekyll-cache/visual-qa/fonts"),
  tag = process.argv[2] || "after";
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ["--disable-gpu", "--disable-webgl"] });
  try {
    const p = await b.newPage({ ...devices["Pixel 5"], viewport: { width: 390, height: 1000 }, deviceScaleFactor: 1 });
    const errors = collectRuntimeErrors(p);
    await preparePage(p, "noon");
    if (!tag.startsWith("before"))
      await p.route("**/assets/js/site-media.mjs*", (r) =>
        r.fulfill({ path: path.resolve("assets/js/site-media.mjs"), contentType: "application/javascript" })
      );
    await p.route("**/assets/fonts/newsreader/Newsreader-Latin.woff2", async (r) => {
      await new Promise((resolve) => setTimeout(resolve, 180));
      await r.continue();
    });
    await p.goto("http://127.0.0.1:8080/blog/2026/build-your-portfolio-website/" + (process.argv[3] ? "?cinematic=live" : ""), { waitUntil: "load" });
    await p.evaluate(async () => {
      await document.fonts.ready;
      window.sample = [];
      window.siteArtChangeLog = () => {
        let el = document.querySelector("h1");
        window.sample.push({
          look: window.siteArt.look,
          elapsed: Math.round(performance.now() - window.start),
          ready: document.fonts.check('600 1em "Newsreader"', "Aa"),
          height: el?.getBoundingClientRect().height,
        });
      };
      addEventListener("siteArtChange", window.siteArtChangeLog);
    });
    await p.locator("#theme-toggle").click();
    await p.evaluate(() => {
      window.start = performance.now();
    });
    await p.locator('#theme-menu [data-look-stop="field-guide"]').tap();
    await p.waitForFunction(() => window.siteArt.look === "field-guide");
    await p.evaluate(async () => {
      await document.fonts.ready;
      window.siteArtChangeLog();
    });
    const sample = await p.evaluate(() => window.sample);
    console.log(tag, JSON.stringify({ sample, errors }));
    fs.writeFileSync(path.join(out, tag + ".json"), JSON.stringify({ sample, errors }));
    await p.locator("#theme-toggle").click();
    await p.screenshot({ path: path.join(out, tag + ".png"), clip: { x: 0, y: 72, width: 390, height: 230 } });
  } finally {
    await b.close();
  }
})();
