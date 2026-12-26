// From the site root, pass an output folder. Requires the site's Playwright dependencies.
const fs = require("node:fs");
const path = require("node:path");
const { chromium, devices } = require(require.resolve("playwright", { paths: [process.cwd()] }));
const { preparePage, collectRuntimeErrors } = require(path.resolve("test/visual/helpers"));
const base = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080";
const out = path.resolve(process.argv[2]);
fs.mkdirSync(out, { recursive: true });
const routes = {
  post: "/blog/2026/build-your-portfolio-website/",
  dw: "/projects/designweaver/",
  why: "/projects/what-happened-and-why/",
};
const cases = (process.env.CASES || "realistic,field-guide,silkscreen,switch-field-guide,switch-silkscreen").split(",");
const waits = Number(process.env.HOLD || 900);

async function sample(browser, slug, width, mode) {
  const switching = mode.startsWith("switch-"),
    look = mode.replace("switch-", ""),
    label = [slug, width, mode].join("-");
  const page = await browser.newPage({
    ...(width === 390 ? devices["Pixel 5"] : {}),
    viewport: { width, height: 1000 },
    deviceScaleFactor: 1,
  });
  const errors = collectRuntimeErrors(page),
    files = [];
  const cdp = await page.context().newCDPSession(page);
  const capture = async (phase) => {
    // Page.screenshot waits for fonts, so use Chromium's screenshot of the actual frame.
    const { data } = await cdp.send("Page.captureScreenshot", {
      clip: { x: 0, y: 0, width, height: width === 390 ? 630 : 530, scale: 1 },
    });
    fs.writeFileSync(path.join(out, label + "-" + phase + ".png"), Buffer.from(data, "base64"));
  };
  await preparePage(page, "noon");
  await page.addInitScript(() => {
    window.shifts = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries())
        if (!e.hadRecentInput) {
          window.shifts.push({
            at: Math.round(e.startTime),
            value: +e.value.toFixed(5),
            nodes: e.sources.map((s) => s.node?.className?.toString().slice(0, 65)),
          });
        }
    }).observe({ type: "layout-shift", buffered: true });
  });
  let release;
  const gate = new Promise((resolve) => (release = resolve));
  try {
    await page.route(/\/assets\/fonts\/.*\.woff2(\?.*)?$/, async (route) => {
      const url = route.request().url();
      if (!switching || /Newsreader|BigShoulders/.test(url)) {
        files.push(url.split("/").pop());
        await gate;
      }
      await route.continue();
    });
    const url = new URL(routes[slug], base);
    if (!switching && look !== "realistic") url.searchParams.set("look", look);
    if (process.env.LIVE) url.searchParams.set("cinematic", "live");
    const response = await page.goto(url.href, {
      waitUntil: "domcontentloaded",
    });
    if (!response.ok()) throw Error(label + " HTTP " + response.status());
    await page.waitForSelector("h1");
    if (process.env.TRIAL_CSS) await page.addStyleTag({ path: process.env.TRIAL_CSS });
    if (switching) {
      await page.evaluate(async () => {
        await document.fonts.ready;
      });
      await page.locator("#theme-toggle").click();
      const stop = page.locator('#theme-menu [data-look-stop="' + look + '"]');
      await stop.waitFor();
      await page.evaluate(() => {
        window.startTime = performance.now();
        addEventListener("siteArtChange", () => (window.switchMs = Math.round(performance.now() - window.startTime)), { once: true });
      });
      if (width === 390) await stop.tap();
      else await stop.click();
      await page.waitForFunction((id) => window.siteArt.look === id, look, {
        timeout: 5000,
      });
      await page.keyboard.press("Escape");
    }
    await page.waitForFunction(() => document.fonts.status === "loading", null, { timeout: 5000 });
    const read = () =>
      page.evaluate(() => {
        const box = (selector) => {
          const e = document.querySelector(selector);
          if (!e) return;
          const r = e.getBoundingClientRect(),
            cs = getComputedStyle(e);
          return {
            y: +r.y.toFixed(2),
            h: +r.height.toFixed(2),
            lines: Math.round(r.height / parseFloat(cs.lineHeight)),
            font: cs.fontFamily,
          };
        };
        return {
          at: Math.round(performance.now()),
          fcp: performance.getEntriesByName("first-contentful-paint")[0]?.startTime,
          look: document.documentElement.dataset.artStyle,
          switchMs: window.switchMs,
          state: document.fonts.status,
          shifts: [...window.shifts],
          pending: [...document.fonts].filter((f) => f.status === "loading").map((f) => f.family),
          overflow: document.documentElement.scrollWidth - innerWidth,
          title: box("h1"),
          sub: box(".paper-subtitle,.post-deck"),
          meta: box(".paper-byline,.post-meta"),
          lead: box(".paper-lead,#markdown-content > p"),
          figure: box(".paper-tour,#markdown-content figure"),
        };
      });
    // Hold actual requests past the 400 ms deadline even on a fast local server.
    await page.waitForTimeout(switching ? Math.max(500, waits - 400) : waits);
    const before = await read();
    if (before.look !== look || !files.length || !before.pending.length) throw Error(label + ": missing delayed font or wrong look");
    await capture("waiting");
    release();
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    await page.waitForTimeout(220);
    const after = await read();
    await capture("ready");
    const result = { label, files, before, after, errors };
    fs.writeFileSync(path.join(out, label + ".json"), JSON.stringify(result, null, 2));
    console.log(
      label,
      "title",
      before.title.h,
      after.title.h,
      "sub",
      before.sub?.h,
      after.sub?.h,
      "intro",
      before.lead?.y,
      after.lead?.y,
      "fig",
      before.figure?.y,
      after.figure?.y,
      "overflow",
      before.overflow,
      after.overflow,
      "errors",
      errors.length
    );
    if (errors.length || after.state !== "loaded" || after.overflow || before.overflow) process.exitCode = 1;
    if (process.env.CHECK_TITLES && Math.abs(before.title.h - after.title.h) > 0.5) process.exitCode = 1;
    return result;
  } finally {
    release();
    await page.close();
  }
}
(async () => {
  const browser = await chromium.launch();
  const results = [];
  try {
    for (const slug of (process.env.ROUTES || "post,dw,why").split(",")) {
      for (const width of (process.env.WIDTHS || "390,1440").split(",").map(Number)) {
        for (const mode of cases) results.push(await sample(browser, slug, width, mode));
      }
    }
    fs.writeFileSync(path.join(out, "results.json"), JSON.stringify({ browser: browser.version(), base, waits, results }, null, 2));
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
