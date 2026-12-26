// Run from the repository root. Serve both variants at the same address so the network
// emulator applies to the document itself as well as all of its subresources.
const path = require("node:path");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { startServer } = require(path.resolve("bin/pages_like_server.cjs"));
const { ROUTES, BLOCKED_URLS, launchArgs } = require(path.resolve("bin/site_probe_lib.cjs"));

const dir = path.resolve(process.env.BUILD || ".jekyll-cache/icon-visit");
const out = path.resolve(".jekyll-cache/visual-qa/icon-priority");
const pages = { projects: "/projects/", publications: "/publications/", cv: "/cv/", blog: "/blog/", post: ROUTES.post.path, home: "/" };
const icons = ["site-icons.css", "academicons.min.css", "scholar-icons.css"];
const rounds = Number(process.env.REPS || 4);
const run = process.env.TAG || "trial";
const results = path.join(out, run + ".csv");
const iconName = (url) => path.posix.basename(new URL(url).pathname);

function documents() {
  fs.mkdirSync(out, { recursive: true });
  const files = {};
  for (const [page, route] of Object.entries(pages)) {
    const uri = "/al-folio" + route;
    const original = fs.readFileSync(path.join(dir, uri, "index.html"), "utf8");
    const changed = [];
    const low = original.replace(/<link\b[^>]+>/gi, (tag) => {
      if (!/\brel=["']preload["']/.test(tag) || !/\bas=["']style["']/.test(tag)) return tag;
      const name = iconName(new URL(tag.match(/\bhref=["']([^"']+)["']/)[1], "https://localhost"));
      if (!icons.includes(name)) return tag;
      assert(!tag.includes("fetchpriority"));
      changed.push(name);
      return tag.replace(/^<link/, '<link fetchpriority="low"');
    });
    assert.deepEqual(changed, icons);
    assert.equal(low.replaceAll('<link fetchpriority="low" rel="preload" as="style"', '<link rel="preload" as="style"'), original);
    assert(original.indexOf("theme.js") < original.indexOf("@view-transition") || page === "home");
    files[page] = { uri };
    for (const [variant, html] of Object.entries({ original, low })) {
      const file = path.join(out, page + "-" + variant + ".html");
      fs.writeFileSync(file, html);
      files[page][variant] = file;
    }
  }
  return files;
}

async function visit(browser, url, width, variant) {
  const page = await browser.newPage({ viewport: { width, height: 800 }, ignoreHTTPSErrors: true, reducedMotion: "no-preference" });
  try {
    const c = await page.context().newCDPSession(page);
    const requests = new Map();
    const failures = [];
    c.on("Network.requestWillBeSent", ({ requestId, request }) => {
      const name = iconName(request.url);
      if (icons.includes(name)) requests.set(requestId, { name, initial: request.initialPriority, last: request.initialPriority });
    });
    c.on("Network.resourceChangedPriority", ({ requestId, newPriority }) => {
      const req = requests.get(requestId);
      if (req) req.last = newPriority;
    });
    page.on("pageerror", (e) => failures.push(e.message));
    page.on("response", (resp) => {
      if (resp.status() >= 400 && resp.url().startsWith(new URL(url).origin)) failures.push(resp.status() + " " + new URL(resp.url()).pathname);
    });
    await c.send("Network.enable");
    await c.send("Network.setBlockedURLs", { urls: BLOCKED_URLS });
    await c.send("Network.emulateNetworkConditions", { offline: false, latency: 40, downloadThroughput: 1250000, uploadThroughput: 625000 });
    await c.send("Emulation.setCPUThrottlingRate", { rate: 3 });
    await page.addInitScript(() => {
      localStorage.setItem("theme", "noon");
      window.shifts = 0;
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) if (!e.hadRecentInput) window.shifts += e.value;
      }).observe({ type: "layout-shift", buffered: true });
    });
    await page.goto(url, { waitUntil: "commit" });
    await page.waitForFunction(() => performance.getEntriesByName("first-contentful-paint").length > 0);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    const row = await page.evaluate((names) => {
      const get = (name) => performance.getEntriesByType("resource").find((e) => e.name.includes("/" + name));
      const finish = (name) => Math.round(get(name)?.responseEnd || 0);
      const end = names.map(finish);
      const sheets = Array.from(document.querySelectorAll("link[rel=stylesheet]")).filter((el) => names.some((n) => el.href.includes("/" + n)));
      return {
        fp: performance.getEntriesByName("first-paint")[0]?.startTime,
        fcp: performance.getEntriesByName("first-contentful-paint")[0]?.startTime,
        css: finish("finishes.css"),
        main: finish("main.css"),
        theme: finish("theme.js"),
        inter: finish("Inter-Latin.woff2"),
        icons: end[0],
        academic: end[1],
        scholar: end[2],
        solid: finish("site-icons/solid.woff2"),
        enabled: sheets.filter((el) => el.sheet).length,
        lowHints: sheets.filter((el) => el.fetchPriority === "low").length,
        shifts: +window.shifts.toFixed(4),
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        look: document.documentElement.dataset.artStyle,
      };
    }, icons);
    assert.deepEqual(failures, []);
    assert.equal(row.enabled, 3);
    assert.equal(row.lowHints, variant === "low" ? 3 : 0);
    assert(row.fp && row.fcp && row.main && row.css && row.icons && row.academic && row.scholar);
    assert.equal(row.look, "realistic");
    assert.deepEqual([...requests.values()].map((r) => r.name).sort(), [...icons].sort());
    const priorities = (key) => icons.map((name) => [...requests.values()].find((r) => r.name === name)[key]).join("/");
    return { ...row, initial: priorities("initial"), last: priorities("last") };
  } finally {
    await page.context().close();
  }
}

(async () => {
  const files = documents();
  if (process.argv.includes("--check")) return console.log("Verified one three-attribute difference per route");
  assert(!fs.existsSync(results), "Choose a new TAG to preserve prior measurements.");
  const swaps = {};
  const server = await startServer({ dir, port: Number(process.env.VISUAL_PORT || 4274), swaps });
  let browser;
  try {
    assert.equal(server.protocol, "h2");
    browser = await chromium.launch({ args: launchArgs("hardware") });
    console.log(server.origin, server.protocol, browser.version());
    let n = 0;
    for (let round = 1; round <= rounds; round++) {
      for (const [j, route] of Object.keys(files).entries()) {
        const { uri } = files[route];
        for (const width of (round + j) % 2 ? [390, 1280] : [1280, 390]) {
          const order = (round + j + Number(width === 390)) % 2 ? ["original", "low"] : ["low", "original"];
          for (const variant of order) {
            swaps[uri] = files[route][variant];
            const row = { round, route, width, variant, ...(await visit(browser, server.origin + uri, width, variant)) };
            if (!n++) fs.writeFileSync(results, Object.keys(row).join(",") + "\n");
            fs.appendFileSync(results, Object.values(row).join(",") + "\n");
            console.log(n, route, width, variant, row.fcp, row.initial);
          }
        }
      }
    }
  } finally {
    await browser?.close();
    await server.close();
  }
})();
