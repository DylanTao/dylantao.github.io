// Keep Chromium's real HTTP cache. Playwright page.route() turns it off.
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const zlib = require("node:zlib");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { chromium } = require("playwright");
const { pinArrivalAvatar } = require("../../../../bin/coastal_probe_avatar.cjs");
const port = Number(process.env.VISUAL_PORT || 4149);
const host = "127.0.0.1";
const base = "http://" + host + ":" + port;
const origin = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080";
const matched = process.env.IDLE_MATCHED === "1";
const directory = path.resolve(".jekyll-cache/visual-qa", matched ? "idle-matched" : "idle");
const read = (name) => fs.readFileSync(name, "utf8").replaceAll("\r\n", "\n");
let control, candidate;
async function loadPair() {
  if (!matched) {
    control = execFileSync("git", ["show", "703933734:assets/js/home.js"], { encoding: "utf8" });
    candidate = read("assets/js/home.js");
    return;
  }
  // Match the current compiled homepage byte for byte, except for the hint guard.
  // Keeping all the code in the control isolates the effect of turning hints on.
  const response = await fetch(origin + "/assets/js/home.js");
  assert(response.ok);
  candidate = await response.text();
  const guard = /if\(\s*!window\.requestIdleCallback\s*\|\|\s*!navigator\.connection\s*\|\|/g;
  assert.equal(candidate.match(guard)?.length, 1, "Locate the idle hint guard again after minification changes");
  control = candidate.replace(guard, (value) => value.replace("if(", "if(true||"));
}
const cache = new Map();
let source, ledger;
async function prepare(url, body) {
  const { pathname } = new URL(url, base);
  const res = body ? null : await fetch(origin + url, { redirect: "manual" });
  const status = res?.status ?? 200;
  let data = body ? Buffer.from(body) : Buffer.from(await res.arrayBuffer());
  if (pathname.endsWith("/home-scene/routine.mjs")) data = Buffer.from(pinArrivalAvatar(data.toString(), "lizard"));
  const headers = {
    "Cache-Control": "public, max-age=600",
    "Content-Type": res?.headers.get("content-type") || "application/javascript; charset=utf-8",
  };
  if (res?.headers.has("location")) headers.location = res.headers.get("location");
  if (/\.([mc]?js|json|svg|css|glb)$/.test(pathname) || headers["Content-Type"].startsWith("text/")) {
    data = zlib.gzipSync(data, { level: 6 });
    headers["Content-Encoding"] = "gzip";
  }
  return { status, headers, data };
}
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, base);
    if (url.origin !== base || req.method !== "GET") {
      res.writeHead(405).end();
      return;
    }
    if (url.pathname.endsWith("/manifest.json") && url.search === "?v=obsolete") {
      res.writeHead(200, { "Cache-Control": "public, max-age=600", "Content-Type": "application/json" }).end('{"stale":true}');
      return;
    }
    const script = url.pathname === "/assets/js/home.js";
    const key = req.url + (script ? ":" + source : "");
    if (!cache.has(key)) cache.set(key, prepare(req.url, script ? (source === "control" ? control : candidate) : null));
    const { headers, data, status } = await cache.get(key);
    if (
      url.pathname.endsWith("manifest.json") ||
      url.pathname.endsWith("controller.mjs") ||
      url.pathname === "/publications/" ||
      url.pathname === "/cv/"
    )
      ledger.push({ path: req.url, bytes: data.length, purpose: req.headers["sec-purpose"] || "" });
    res.writeHead(status, headers).end(data);
  } catch (e) {
    res.writeHead(502).end();
    console.error(e);
  }
});
async function visit(name) {
  source = name.includes("base") ? "control" : "candidate";
  ledger = [];
  const fast = name.startsWith("paint") || name.startsWith("link");
  const browser = await chromium.launch({
    args: fast ? ["--disable-gpu", "--disable-software-rasterizer"] : ["--use-angle=d3d11", "--ignore-gpu-blocklist"],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, timezoneId: "America/Los_Angeles" });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setBlockedURLs", { urls: ["*://www.google-analytics.com/*", "*://www.googletagmanager.com/*", "*://plausible.io/*"] });
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 45,
      downloadThroughput: 1250000,
      uploadThroughput: 1250000,
      connectionType: "wifi",
    });
    await page.addInitScript(() => {
      const NativeDate = Date,
        fixed = NativeDate.parse("2026-10-23T13:00:00-07:00");
      window.Date = new Proxy(NativeDate, {
        apply: () => new NativeDate(fixed).toString(),
        construct: (target, args) => Reflect.construct(target, args.length ? args : [fixed]),
        get: (target, prop) => (prop === "now" ? () => fixed : Reflect.get(target, prop)),
      });
    });
    await page.addInitScript(() => {
      performance.setResourceTimingBufferSize(1200);
      localStorage.setItem("coastal-home-visited", "1");
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(base + "/?sound=0", { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    if (name === "paint-stale") {
      assert.equal(await page.evaluate(async () => (await (await fetch("/assets/models/home/manifest.json?v=obsolete")).json()).stale), true);
    }
    const btn = page.locator('[data-home-desk-mode="3d"]');
    if (name.startsWith("link")) await page.locator(".home-btn-primary[href='/publications/']").first().hover();
    else if (!name.startsWith("paint-idle")) await btn.hover();
    await page.waitForTimeout(1000);
    const screen = await page.evaluate(() => {
      const c = navigator.connection;
      return {
        fp: performance.getEntriesByType("paint").map((e) => [e.name, Math.round(e.startTime)]),
        load: Math.round(performance.getEntriesByType("navigation")[0].loadEventEnd),
        connection: c && [c.type, c.effectiveType, c.downlink, c.saveData],
        ready: document.readyState,
        visibility: document.visibilityState,
        sceneState: document.querySelector("[data-home-desk-scene]").dataset.sceneState,
        initial: performance
          .getEntriesByType("resource")
          .filter((e) => /\/models\/home\/|controller\.mjs/.test(e.name))
          .map((e) => new URL(e.name).pathname),
        click: performance.now(),
      };
    });
    if (name.startsWith("paint-idle")) {
      assert.deepEqual(screen.initial, []);
      assert.deepEqual(ledger, []);
    }
    const data = { name, screen };
    if (name === "paint-stale") {
      const key = new URL(ledger.find((entry) => entry.path.includes("manifest.json")).path, base);
      assert.notEqual(key.searchParams.get("v"), "obsolete");
      data.hint = await page.evaluate(async (url) => {
        const config = await (await fetch(url)).json();
        const samples = performance.getEntriesByName(url);
        return { shell: config.shell, wireBytes: samples.map((e) => e.transferSize) };
      }, key.href);
      assert.equal(data.hint.shell, "home-shell.glb");
      assert.equal(data.hint.wireBytes.length, 2);
      assert.equal(data.hint.wireBytes[1], 0);
    }
    if (name.startsWith("link")) {
      await page.locator(".home-btn-primary[href='/publications/']").first().click();
      await page.waitForURL(/\/publications\//);
      data.navigation = await page.evaluate(() => {
        const n = performance.getEntriesByType("navigation")[0];
        return {
          transfer: n.transferSize,
          body: n.encodedBodySize,
          first: n.responseStart,
          last: n.responseEnd,
          load: n.loadEventEnd,
          delivery: n.deliveryType,
        };
      });
    } else if (!fast) {
      await btn.click();
      const el = page.locator("[data-home-desk-scene]");
      await el.scrollIntoViewIfNeeded();
      await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 160000 });
      const opening = await el.evaluate((e, click) => {
        const done = performance.now();
        const s = e.getSceneEvidence();
        const gl = e.querySelector("canvas").getContext("webgl2"),
          ext = gl.getExtension("WEBGL_debug_renderer_info");
        const records = performance
          .getEntriesByType("resource")
          .filter((e) => /(manifest\.json|controller\.mjs|home-shell\.glb)/.test(e.name))
          .map((e) => ({
            url: new URL(e.name).pathname,
            start: Math.round(e.startTime - click),
            end: Math.round(e.responseEnd - click),
            duration: Math.round(e.duration),
            transferred: e.transferSize,
            body: e.encodedBodySize,
          }));
        return {
          wall: Math.round(done - click),
          firstFrame: Math.round(s.loading.firstFrameMilliseconds),
          stages: Object.fromEntries(s.loading.stages.map((v) => [v.stage, Math.round(v.milliseconds)])),
          records,
          gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null,
          avatar: s.avatarId,
          dimensions: [s.canvasWidth, s.canvasHeight],
          draws: s.drawCalls,
          cache: s.loading.lightCache?.state,
        };
      }, screen.click);
      data.opening = opening;
      await el.locator("canvas.home-desk-corner-canvas").screenshot({ path: path.join(directory, name + ".png") });
      assert.equal(opening.avatar, "lizard");
    }
    Object.assign(data, { ledger, errors });
    fs.writeFileSync(path.join(directory, name + ".json"), JSON.stringify(data, null, 2));
    console.log(name, screen.fp, screen.load, screen.connection, screen.initial, data.opening?.wall, data.navigation, ledger, errors);
    assert.equal(errors.length, 0);
    if (data.opening) {
      assert.equal(data.opening.cache, "restored");
      assert.equal(ledger.filter((v) => v.path.includes("manifest.json")).length, 1);
      assert.deepEqual(screen.initial, source === "candidate" ? ["/assets/models/home/manifest.json"] : []);
      assert(data.opening.draws > 0);
    }
  } finally {
    await browser.close();
  }
}
(async () => {
  fs.mkdirSync(directory, { recursive: true });
  await loadPair();
  server.listen(port, host);
  try {
    for (const name of process.argv.slice(2)) await visit(name);
  } finally {
    server.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
