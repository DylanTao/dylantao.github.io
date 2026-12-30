"use strict";

// Run from the site root with an external scratch folder as the first argument.
// Usage: node compare.cjs <scratch> [--desktop | --mobile] [--ordinary | --save | --close] [--out=run1]
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const local = require("node:module").createRequire(path.join(process.cwd(), "package.json"));
const { chromium } = local("playwright");
const { PNG } = local("pngjs");
const base = "http://127.0.0.1:8080";
const url = base + "/blog/?look=realistic";
const args = process.argv.slice(2);
const label = args.find((a) => a.startsWith("--out="))?.slice(6) || "capture";
assert.match(label, /^[A-Za-z0-9_-]+$/);
const root = args[0];
assert(path.isAbsolute(root) && !root.toLowerCase().startsWith(process.cwd().toLowerCase()));
const out = path.join(root, label);
fs.mkdirSync(out, { recursive: true });
const image = (u) => /\/assets\/img\/media-controls\/looks\/[^/]+\.webp$/.test(new URL(u).pathname);
const code = (v) => fs.readFileSync(path.join(root, v, "assets/js/site-media.mjs"));
const sha = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex");
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(predicate, what, ms = 12000) {
  const until = Date.now() + ms;
  while (!predicate()) {
    if (Date.now() > until) throw new Error("Timed out waiting for " + what);
    await delay(40);
  }
}
async function run(browser, device, mode, variant) {
  const mobile = device === "mobile";
  const viewport = mobile ? { width: 390, height: 1000 } : { width: 1440, height: 1000 };
  const id = [device, mode, variant].join("-");
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    isMobile: mobile,
    hasTouch: mobile,
    locale: "en-US",
    timezoneId: "America/Los_Angeles",
    colorScheme: "light",
    reducedMotion: "reduce",
    serviceWorkers: "block",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const cdp = await context.newCDPSession(page);
  const errors = [],
    requests = new Map(),
    cached = new Set(),
    bodies = [];
  let moduleCount = 0,
    paused = null;
  const src = code(variant);
  const result = { id, device, mode, variant, viewport, url, sourceSha256: sha(src), errors };
  const write = () => fs.writeFileSync(path.join(out, id + ".json"), JSON.stringify(result, null, 2) + "\n");
  try {
    page.on("pageerror", (error) => errors.push(error.message));
    await cdp.send("Network.enable");
    cdp.on("Network.requestWillBeSent", ({ requestId, request }) => {
      if (image(request.url)) requests.set(requestId, { requestId, url: request.url, name: path.basename(new URL(request.url).pathname) });
    });
    cdp.on("Network.requestServedFromCache", ({ requestId }) => cached.add(requestId));
    cdp.on("Network.responseReceived", ({ requestId, response }) => {
      const row = requests.get(requestId);
      if (row)
        Object.assign(row, {
          status: response.status,
          mime: response.mimeType,
          fromDiskCache: !!response.fromDiskCache,
          fromServiceWorker: !!response.fromServiceWorker,
          protocol: response.protocol,
        });
    });
    cdp.on("Network.loadingFinished", ({ requestId, encodedDataLength }) => {
      const row = requests.get(requestId);
      if (row) Object.assign(row, { finished: true, cdpTransfer: encodedDataLength });
    });
    cdp.on("Network.loadingFailed", ({ requestId, errorText }) => {
      if (requests.has(requestId)) errors.push(requests.get(requestId).name + " " + errorText);
    });
    page.on("response", (response) => {
      if (!image(response.url())) return;
      const item = { name: path.basename(new URL(response.url()).pathname), status: response.status() };
      bodies.push(item);
      Promise.all([response.body(), response.request().sizes()])
        .then(([buf, sizes]) => {
          Object.assign(item, {
            bodyBytes: buf.length,
            sha256: sha(buf),
            responseBodySize: sizes.responseBodySize,
            responseHeadersSize: sizes.responseHeadersSize,
          });
        })
        .catch((err) => {
          item.error = String(err);
          errors.push(item.error);
        });
    });
    await page.addInitScript((save) => {
      sessionStorage.setItem("theme", "noon");
      sessionStorage.setItem("theme-manual", "true");
      localStorage.setItem("theme", "noon");
      localStorage.setItem("site-effects", "off");
      performance.setResourceTimingBufferSize(3000);
      if (save) {
        if (!navigator.connection) Object.defineProperty(navigator, "connection", { value: {} });
        Object.defineProperty(navigator.connection, "saveData", { configurable: true, value: true });
      }
    }, mode === "save");
    // Use CDP Fetch on the one JS URL only, then remove interception completely before opening.
    // Do not install a Playwright page.route, which disables the HTTP cache.
    cdp.on("Fetch.requestPaused", (event) => {
      const u = new URL(event.request.url);
      if (u.pathname.endsWith("/assets/js/site-media.mjs")) {
        moduleCount++;
        cdp
          .send("Fetch.fulfillRequest", {
            requestId: event.requestId,
            responseCode: 200,
            responseHeaders: [{ name: "Content-Type", value: "text/javascript; charset=utf-8" }],
            body: src.toString("base64"),
          })
          .catch((err) => errors.push(String(err)));
      } else if (mode === "close" && u.pathname.endsWith("/looks/realistic.webp")) {
        paused = event.requestId;
      } else {
        cdp.send("Fetch.continueRequest", { requestId: event.requestId }).catch((err) => errors.push(String(err)));
      }
    });
    await cdp.send("Fetch.enable", { patterns: [{ urlPattern: "*assets/js/site-media.mjs*", requestStage: "Request" }] });
    await page.goto(url, { waitUntil: "load", timeout: 45000 });
    const owner = page
      .locator("[data-theme-control]")
      .filter({ has: page.locator("[data-theme-toggle]:visible") })
      .first();
    const toggle = owner.locator("[data-theme-toggle]");
    const panel = owner.locator("[data-theme-menu]");
    const preview = panel.locator(".coastal-look-picture[data-shown]").last();
    await toggle.waitFor({ state: "visible" });
    await panel.locator('.coastal-look-slider[aria-valuetext="Photoreal"]').waitFor({ state: "attached" });
    await page.waitForFunction(() => !!window.siteTime && !!window.siteArt && !!window.siteSound);
    await page.evaluate(() => document.fonts.ready.then(() => true));
    assert.equal(moduleCount, 1, "expected exactly one local module substitution");
    await cdp.send("Fetch.disable");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: false });
    result.hydration = await page.evaluate(() => ({
      saveData: !!navigator.connection?.saveData,
      look: siteArt.look,
      theme: document.documentElement.dataset.themeMode,
      hidden: document.hidden,
      ready: document.readyState,
    }));
    assert.equal(result.hydration.saveData, mode === "save");
    assert.equal(requests.size, 0, "cold preview state");
    if (mode === "close")
      await cdp.send("Fetch.enable", { patterns: [{ urlPattern: "*assets/img/media-controls/looks/realistic.webp*", requestStage: "Request" }] });
    const open = async () => {
      if (mobile) await toggle.tap();
      else await toggle.click();
      await panel.waitFor({ state: "visible" });
    };
    const close = async () => {
      await page.keyboard.press("Escape");
      await panel.waitFor({ state: "hidden" });
    };
    await open();
    if (mode === "close") {
      await waitFor(() => paused, "the paused preview");
      await close();
      result.closedBeforeImage = await panel.evaluate((el) => el.hidden && !el.querySelector(".coastal-look-picture[data-shown]"));
      assert.ok(result.closedBeforeImage);
      await cdp.send("Fetch.continueRequest", { requestId: paused });
      await cdp.send("Fetch.disable");
      await cdp.send("Network.setCacheDisabled", { cacheDisabled: false });
    }
    async function snapshot(expected, name) {
      await preview.waitFor({ state: "attached" });
      await waitFor(
        () =>
          requests.size >= expected &&
          [...requests.values()].every((r) => r.finished) &&
          bodies.length === requests.size &&
          bodies.every((r) => r.bodyBytes || r.error),
        name + " preview bodies"
      );
      await delay(300);
      const network = [...requests.values()].map((r) => ({ ...r, cacheEvent: cached.has(r.requestId) }));
      const timing = await page.evaluate(() =>
        performance
          .getEntriesByType("resource")
          .filter((t) => t.name.includes("/assets/img/media-controls/looks/"))
          .map((t) => ({
            url: t.name,
            initiator: t.initiatorType,
            encodedBodySize: t.encodedBodySize,
            transferSize: t.transferSize,
            deliveryType: t.deliveryType || null,
          }))
      );
      const sum = (rows, key) => rows.reduce((s, r) => s + (r[key] || 0), 0);
      result[name] = {
        count: network.length,
        bodyBytes: sum(bodies, "bodyBytes"),
        responseBodySize: sum(bodies, "responseBodySize"),
        cdpTransfer: sum(network, "cdpTransfer"),
        cacheEvents: network.filter((r) => r.fromDiskCache || r.cacheEvent).length,
        resourceTimingTransfer: sum(timing, "transferSize"),
        resourceTimingEncoded: sum(timing, "encodedBodySize"),
        network,
        responses: bodies.map((x) => ({ ...x })),
        timing,
      };
      write();
      assert.equal(network.length, expected, name + " requests");
      assert.equal(bodies.length, expected, name + " actual responses");
      assert.ok(network.every((r) => r.status === 200 && r.finished && r.mime === "image/webp"));
      assert.ok(bodies.every((r) => r.bodyBytes > 0));
      assert.equal(network[0].name, "realistic.webp");
      assert.equal(new Set(network.map((r) => r.name)).size, expected);
    }
    const initial = variant === "after" && mode !== "ordinary" ? 1 : 7;
    await snapshot(initial, "initial");
    if (mode !== "close") await close();
    await open();
    await snapshot(mode === "save" && variant === "after" ? 1 : 7, "reopened");
    await preview.waitFor({ state: "visible" });
    const size = await preview.evaluate((i) => [i.naturalWidth, i.naturalHeight]);
    assert.deepEqual(size, [736, 216]);
    // No page styling overrides. Capture the same selected look after the sheet settles.
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await page.mouse.move(0, 0);
    await delay(350);
    await panel.screenshot({ path: path.join(out, id + "-panel.png"), animations: "disabled" });
    await panel.locator(".coastal-look-window").screenshot({ path: path.join(out, id + "-look.png"), animations: "disabled" });
    assert.deepEqual(errors, []);
    write();
    console.log(
      id,
      "initial",
      result.initial.count,
      result.initial.bodyBytes,
      "bytes, transfer",
      result.initial.cdpTransfer,
      "cache events",
      result.initial.cacheEvents,
      "reopened",
      result.reopened.count
    );
    return result;
  } catch (error) {
    result.failure = error.stack;
    result.lastRequests = [...requests.values()];
    result.lastBodies = bodies;
    write();
    await page.screenshot({ path: path.join(out, id + "-failed.png"), timeout: 4000 }).catch(() => {});
    throw error;
  } finally {
    await context.close();
  }
}
function compare(a, b, name) {
  const read = (id) => PNG.sync.read(fs.readFileSync(path.join(out, id + "-" + name + ".png")));
  const x = read(a.id),
    y = read(b.id);
  const size = [x.width, x.height],
    other = [y.width, y.height];
  if (x.width !== y.width || x.height !== y.height) return { size, other, changed: null };
  let changed = 0,
    maxDelta = 0,
    abs = 0;
  for (let i = 0; i < x.data.length; i += 4) {
    let peak = 0;
    for (let c = 0; c < 3; c++) {
      const d = Math.abs(x.data[i + c] - y.data[i + c]);
      abs += d;
      peak = Math.max(peak, d);
    }
    if (peak) changed++;
    maxDelta = Math.max(maxDelta, peak);
  }
  return { size, changed, maxDelta, meanAbs: abs / (x.width * x.height * 3) };
}
(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost"] });
  const summary = [];
  try {
    for (const device of ["desktop", "mobile"]) {
      if ((args.includes("--desktop") || args.includes("--mobile")) && !args.includes("--" + device)) continue;
      for (const mode of ["ordinary", "save", "close"]) {
        if (["ordinary", "save", "close"].some((s) => args.includes("--" + s)) && !args.includes("--" + mode)) continue;
        const before = await run(browser, device, mode, "before");
        const after = await run(browser, device, mode, "after");
        const row = {
          device,
          mode,
          before: [before.initial.count, before.initial.bodyBytes],
          after: [after.initial.count, after.initial.bodyBytes],
          reopened: [before.reopened.count, after.reopened.count],
          panel: compare(before, after, "panel"),
          look: compare(before, after, "look"),
        };
        assert.equal(
          before.initial.responses.find((r) => r.name === "realistic.webp").sha256,
          after.initial.responses.find((r) => r.name === "realistic.webp").sha256
        );
        summary.push(row);
        console.log(JSON.stringify(row));
        fs.writeFileSync(path.join(out, "summary.json"), JSON.stringify({ browser: browser.version(), url, summary }, null, 2) + "\n");
      }
    }
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
