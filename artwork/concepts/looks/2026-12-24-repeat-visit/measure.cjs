// From the repository root, node <this file> <built-site-directory> [pairs] [route names, comma-separated].
const { chromium } = require("playwright");
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { startServer } = require(path.resolve("bin/pages_like_server.cjs"));
const { ROUTES, BLOCKED_URLS } = require(path.resolve("bin/site_probe_lib.cjs"));
const root = path.resolve(process.argv[2] || "_site");
const names = (process.argv[4] || "home,blog,publications,cv,post,project").split(",");
const pairs = Number(process.argv[3] || 3);
const out = path.resolve(".jekyll-cache/visual-qa/repeat");
fs.mkdirSync(out, { recursive: true });
async function read(context, origin, name, run, visit) {
  const page = await context.newPage();
  const net = await context.newCDPSession(page);
  await net.send("Network.enable");
  await net.send("Network.setBlockedURLs", { urls: [...BLOCKED_URLS, "*livereload.js*"] });
  await net.send("Network.emulateNetworkConditions", { offline: false, latency: 40, downloadThroughput: 1250000, uploadThroughput: 625000 });
  const errors = [],
    remote = [];
  page.on("response", (response) => {
    if (!response.url().startsWith(origin + "/")) {
      if (/^https?:/.test(response.url())) remote.push(new URL(response.url()).hostname);
      return;
    }
    if (response.status() >= 400) errors.push(new URL(response.url()).pathname);
  });
  const response = await page.goto(origin + ROUTES[name].path, { waitUntil: "load", timeout: 45000 });
  assert.equal(response.status(), 200);
  assert.equal(response.headers()["cache-control"], "max-age=600");
  await page.waitForTimeout(1100);
  const data = await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    const assets = performance.getEntriesByType("resource").filter((r) => r.name.startsWith(location.origin + "/"));
    const hits = assets.filter((r) => r.transferSize === 0 && r.encodedBodySize > 0);
    const miss = assets.filter((r) => r.transferSize > 0);
    const bytes = miss.reduce((n, r) => n + r.transferSize, 0);
    const fcp = performance.getEntriesByName("first-contentful-paint")[0];
    return {
      protocol: nav.nextHopProtocol,
      cache: nav.deliveryType || "",
      navBytes: nav.transferSize,
      assets: assets.length,
      hits: hits.length,
      wire: miss.length,
      unknown: assets.length - hits.length - miss.length,
      assetBytes: bytes,
      total: bytes + nav.transferSize,
      paintMs: fcp ? Math.round(fcp.startTime) : null,
      loadMs: Math.round(nav.loadEventEnd),
      text: document.body.innerText.trim().length,
      misses: miss.map((r) => ({ file: new URL(r.name).pathname, bytes: r.transferSize })),
    };
  });
  assert.deepEqual(remote, []);
  assert.deepEqual(errors, []);
  assert.ok(data.text > 200);
  assert.ok(data.paintMs > 0);
  if (visit === "cold") assert.ok(data.assetBytes > 0);
  else if (!data.hits) {
    console.log("repeat", data.navBytes, data.total, data.unknown, data.assets, data.misses.slice(0, 3));
    throw Error("No browser hits");
  }
  await page.close();
  console.log(name, run, visit, data.protocol, data.total, data.hits, data.assets, data.paintMs, data.loadMs);
  return { name, run, visit, ...data };
}
(async () => {
  const server = await startServer({ dir: root, port: 4122, plain: true });
  let browser;
  try {
    browser = await chromium.launch({
      args: [
        "--disable-gpu",
        "--disable-webgl",
        "--disable-background-networking",
        "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
        "--proxy-server=http://127.0.0.1:9",
        "--proxy-bypass-list=127.0.0.1",
      ],
    });
    const rows = [];
    console.log(browser.version(), server.protocol);
    for (let run = 1; run <= pairs; run++)
      for (const name of names) {
        const context = await browser.newContext({
          viewport: { width: 1440, height: 1000 },
          deviceScaleFactor: 1,
          ignoreHTTPSErrors: true,
          serviceWorkers: "block",
          locale: "en-US",
          timezoneId: "America/Los_Angeles",
        });
        await context.addInitScript(() => {
          performance.setResourceTimingBufferSize(2000);
          navigator.sendBeacon = () => false;
        });
        try {
          for (const visit of ["cold", "repeat"]) rows.push(await read(context, server.origin, name, run, visit));
        } finally {
          await context.close();
        }
        fs.writeFileSync(path.join(out, "visits.json"), JSON.stringify({ version: browser.version(), protocol: server.protocol, rows }, null, 2));
      }
    const columns = ["name", "run", "visit", "cache", "navBytes", "assets", "hits", "wire", "unknown", "assetBytes", "total", "paintMs", "loadMs"];
    fs.writeFileSync(path.join(out, "visits.csv"), [columns.join(","), ...rows.map((row) => columns.map((c) => row[c]).join(","))].join("\n") + "\n");
  } finally {
    await browser?.close();
    await server.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
