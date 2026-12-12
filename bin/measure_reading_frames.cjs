// Y6. Run against the local production preview, served at the root.
// node bin/measure_reading_frames.cjs http://127.0.0.1:4187/ .jekyll-cache/visual-qa/reading-frames.json
// Use a fresh page for each cell. Reverse the order on the second pass. The measure is page-wide
// Chromium ScriptDuration divided by animation frames, including any other work on the reading page.
// Compare open to closed at the same Duh setting, and present to absent at the same panel setting.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { chromium } = require("playwright");
const { ROUTES, launchArgs, BLOCKED_URLS } = require("./site_probe_lib.cjs");

const viewport = { width: 1440, height: 1000 };
const condition = { cpu: 6, gpu: "software", down: 10, up: 5, latency: 40, viewport, sampleMs: 6000 };
const cases = [
  { duh: false, panel: false },
  { duh: true, panel: false },
  { duh: true, panel: true },
  { duh: false, panel: true },
];

function readingURL(base) {
  const url = new URL(base);
  if (url.username || url.password || url.protocol !== "http:" || !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) || url.pathname !== "/")
    throw new Error("Serve the build at the root of a local HTTP preview");
  return new URL(ROUTES.post.path, url.origin);
}

async function metrics(cdp) {
  const { metrics } = await cdp.send("Performance.getMetrics");
  return Object.fromEntries(metrics.map(({ name, value }) => [name, value]));
}

function sample(before, after, frames) {
  const elapsed = after.Timestamp - before.Timestamp;
  if (!(frames > 0 && elapsed > 0)) throw new Error("Empty frame sample");
  const delta = (name) => {
    const value = after[name] - before[name];
    if (!(value >= 0)) throw new Error("Missing or reset counter " + name);
    return value;
  };
  return {
    frames,
    elapsed,
    fps: frames / elapsed,
    scriptMs: (1000 * delta("ScriptDuration")) / frames,
    layoutMs: (1000 * delta("LayoutDuration")) / frames,
    styleMs: (1000 * delta("RecalcStyleDuration")) / frames,
    layouts: delta("LayoutCount"),
  };
}

async function measure(browser, url, { duh, panel }) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, timezoneId: "America/Los_Angeles", serviceWorkers: "block" });
  try {
    const errors = [];
    await context.route("**/*", (route) => {
      const request = new URL(route.request().url());
      if (request.origin !== url.origin || /livereload|visitor-count|read-count|analytics|gtag/.test(request.pathname))
        return route.fulfill({ status: 200, body: "" });
      if (!duh && request.pathname === "/assets/js/companion/duh-page.mjs")
        return route.fulfill({ status: 200, contentType: "text/javascript", body: "export {};" });
      return route.continue();
    });
    await context.addInitScript(() => {
      sessionStorage.setItem("theme", "noon");
      sessionStorage.setItem("theme-manual", "true");
    });
    const page = await context.newPage();
    page.on("pageerror", (error) => errors.push(error.message));
    const cdp = await context.newCDPSession(page);
    await cdp.send("Performance.enable");
    await cdp.send("Network.enable");
    await cdp.send("Network.setBlockedURLs", { urls: BLOCKED_URLS });
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: condition.latency,
      downloadThroughput: (condition.down * 1e6) / 8,
      uploadThroughput: (condition.up * 1e6) / 8,
    });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: condition.cpu });
    const response = await page.goto(url.href, { timeout: 90000 });
    if (!response?.ok() || page.url() !== url.href) throw new Error("Reading route unavailable");
    await page.evaluate(() => document.fonts.ready);
    if (duh) await page.locator(".duh-companion").waitFor({ state: "attached" });
    if (panel) await page.locator("[data-theme-toggle]:visible").first().click();
    await page.mouse.move(0, 500);
    // Exclude entry, opening motion and the first ink decision. Cover five panel polling periods.
    await page.waitForTimeout(4500);
    const check = async () => {
      const state = await page.evaluate(() => ({
        duh: !!document.querySelector(".duh-companion"),
        panel: !!document.querySelector("[data-theme-menu]:not([hidden])"),
        reader: !!document.querySelector("article"),
        ink: !!window.siteGlass,
        theme: document.documentElement.dataset.themeMode,
        fallback: document.querySelector(".duh-companion")?.dataset.fallback,
      }));
      if (state.duh !== duh || state.panel !== panel || !state.reader || !state.ink || state.theme !== "noon" || errors.length)
        throw new Error(JSON.stringify({ duh, panel, state, errors }));
      return state;
    };
    const state = await check();
    const before = await metrics(cdp);
    const frames = await page.evaluate(
      (ms) =>
        new Promise((resolve) => {
          const start = performance.now();
          let n = 0;
          function count(now) {
            n++;
            if (now - start >= ms) resolve(n);
            else requestAnimationFrame(count);
          }
          requestAnimationFrame(count);
        }),
      condition.sampleMs
    );
    const after = await metrics(cdp);
    const endState = await check();
    if (state.fallback !== endState.fallback) throw new Error("Companion rendering changed during sampling");
    return { ...state, ...sample(before, after, frames) };
  } finally {
    await context.close();
  }
}

async function main() {
  const url = readingURL(process.argv[2]);
  const file = path.resolve(process.argv[3] || ".jekyll-cache/visual-qa/reading-frames.json");
  if (fs.existsSync(file)) throw new Error("Choose a new output file");
  const report = { path: url.pathname, condition, processor: os.cpus()[0].model, results: [] };
  const browser = await chromium.launch({ args: launchArgs(condition.gpu) });
  try {
    report.browser = browser.version();
    for (const item of [...cases, ...[...cases].reverse()]) {
      const result = await measure(browser, url, item);
      report.results.push(result);
      console.log(JSON.stringify(result));
    }
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(report, null, 2) + "\n", { flag: "wx" });
  } finally {
    await browser.close();
  }
}

if (require.main === module)
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
module.exports = { readingURL, sample };
