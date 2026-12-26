// Keep Chromium's real HTTP cache. Playwright page.route() turns it off.
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const zlib = require("node:zlib");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { chromium } = require("playwright");
const { pinArrivalAvatar } = require(path.resolve("bin/coastal_probe_avatar.cjs"));
const port = Number(process.env.VISUAL_PORT || 4163);
const host = "127.0.0.1";
const base = "http://" + host + ":" + port;
const origin = process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080";

const directory = path.resolve(".jekyll-cache/visual-qa/first-request");
const files = ["/assets/js/home.js", "/assets/js/home-scene/controller.mjs"];
const controls = files.map((f) => execFileSync("git", ["show", "37ef5c318:" + f.substring(1)], { encoding: "utf8" }));
const experiments = files.map((f) => fs.readFileSync(f.substring(1), "utf8").replaceAll("\r\n", "\n"));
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

    const ix = files.indexOf(url.pathname);
    const key = req.url + (ix >= 0 ? ":" + source : "");
    if (!cache.has(key)) cache.set(key, prepare(req.url, ix >= 0 ? (source === "control" ? controls : experiments)[ix] : null));
    const { headers, data, status } = await cache.get(key);
    if (/(manifest\.json|controller\.mjs|home-shell\.glb|home\.js)$/.test(url.pathname)) ledger.push({ path: req.url, bytes: data.length });
    res.writeHead(status, headers).end(data);
  } catch (e) {
    res.writeHead(502).end();
    console.error(e);
  }
});
async function measureWarm() {
  source = "candidate";
  ledger = [];
  const out = path.join(directory, "session.json");
  await require("node:util").promisify(require("node:child_process").execFile)(
    process.execPath,
    ["bin/measure_coastal_startup.cjs", "--url", base + "/?sound=0", "--warm", "--idle", "0", "--time", "2026-10-23T13:00:00-07:00", "--out", out],
    { env: { ...process.env, OVERRIDES: "" }, timeout: 300000 }
  );
  const { result } = JSON.parse(fs.readFileSync(out, "utf8"));
  assert.ok(!result.failure, JSON.stringify(result.failure));
  for (const run of [result.prime, result]) {
    const { room, avatarId, loading } = run.evidence;
    console.log(
      room,
      avatarId,
      loading.lightCache.state,
      run.clickToReadyMs,
      run.wallMs,
      run.httpCache,
      run.requests.map((v) => v.transferSize)
    );
    assert.equal(room, "study");
    assert.equal(avatarId, "lizard");
    assert.equal(loading.lightCache.state, "restored");
    assert.equal(run.httpCache, "native");
    assert.deepEqual(run.errors, []);
    assert.equal(run.requests.length, 3);
    assert.ok(run.requests.every((v) => (run === result ? v.transferSize === 0 : v.transferSize > 0)));
  }
}
async function visit(name) {
  if (name === "warm") return measureWarm();
  source = name.includes("base") ? "control" : "candidate";
  ledger = [];

  const hover = name.includes("hover");
  const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, timezoneId: "America/Los_Angeles" });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setBlockedURLs", {
      urls: ["*://*:35729/livereload.js*", "*://www.google-analytics.com/*", "*://www.googletagmanager.com/*", "*://plausible.io/*"],
    });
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
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(base + "/?sound=0", { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);

    const btn = page.locator('[data-home-desk-mode="3d"]');
    if (hover) await btn.hover();
    await page.waitForTimeout(900);
    const screen = await page.evaluate(() => {
      const host = document.querySelector("[data-home-desk-scene]");
      window.visit = {};
      document.getElementById("home-3d").addEventListener("click", () => (window.visit.click = performance.now()), { once: true, capture: true });
      new MutationObserver(() => {
        if (host.dataset.loadingStage === "home") window.visit.home ??= performance.now();
        if (host.dataset.sceneState === "ready") window.visit.ready ??= performance.now();
      }).observe(host, { attributes: true, attributeFilter: ["data-scene-state", "data-loading-stage"] });
      return {
        fp: performance.getEntriesByType("paint").map((e) => [e.name, Math.round(e.startTime)]),
        load: Math.round(performance.getEntriesByType("navigation")[0].loadEventEnd),
        initial: performance
          .getEntriesByType("resource")
          .filter((e) => /\/models\/home\/|controller\.mjs/.test(e.name))
          .map((e) => new URL(e.name).pathname),
        eligible: [navigator.connection?.effectiveType, navigator.connection?.downlink],
      };
    });
    assert.deepEqual(screen.initial, hover ? ["/assets/models/home/manifest.json"] : []);
    const data = { name, screen };
    if (name.startsWith("paint-")) {
      assert.deepEqual(errors, []);
      console.log(name, screen.fp.at(-1)?.[1], screen.load, ledger[0]?.bytes);
      fs.writeFileSync(path.join(directory, name + ".json"), JSON.stringify({ name, screen, ledger }, null, 2));
      return;
    }
    {
      await btn.click();
      const el = page.locator("[data-home-desk-scene]");
      await el.scrollIntoViewIfNeeded();
      await page.waitForFunction(() => document.querySelector("[data-home-desk-scene]")?.dataset.sceneState === "ready", null, { timeout: 160000 });
      const opening = await el.evaluate((e) => {
        const { ready: done, click, home } = window.visit;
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
          home: Math.round(home - click),
          room: s.currentRoom,
          firstFrame: Math.round(s.loading.firstFrameMilliseconds),
          stages: Object.fromEntries(s.loading.stages.map((v) => [v.stage, Math.round(v.milliseconds)])),
          records,
          gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null,
          avatar: s.avatarId,
          dimensions: [s.canvasWidth, s.canvasHeight],
          draws: s.drawCalls,
          cache: s.loading.lightCache?.state,
        };
      });
      data.opening = opening;
      await el.locator("canvas.home-desk-corner-canvas").screenshot({ path: path.join(directory, name + ".png") });
      assert.equal(opening.avatar, "lizard");
    }
    Object.assign(data, { ledger, errors });
    fs.writeFileSync(path.join(directory, name + ".json"), JSON.stringify(data, null, 2));

    const { wall, records, home, draws, room, avatar, cache: light } = data.opening;
    const ms = records.filter((r) => r.url.endsWith("manifest.json")),
      sh = records.filter((r) => r.url.endsWith("home-shell.glb"));
    console.log(
      name,
      "FCP",
      screen.fp.at(-1)?.[1],
      "home",
      home,
      "manifest",
      ms.map((m) => [m.start, m.end]),
      "shell",
      sh[0]?.start,
      sh[0]?.end,
      "ready",
      wall,
      "draws",
      draws,
      room,
      avatar,
      light
    );
    assert.equal(errors.length, 0);
    assert.equal(light, "restored");
    assert.equal(ledger.filter((v) => v.path.includes("manifest.json")).length, 1);
    assert.equal(ledger.filter((v) => v.path.includes("home-shell.glb")).length, 1);
    assert.ok(draws > 0 && wall > 0 && home > 0);
    assert.equal(room, "study");
    assert.equal(ms.filter((m) => m.transferred > 0).length, 1);
    assert.equal(sh.length, 1);
    assert.ok(sh[0].start >= home - 1);
    if (source === "candidate") {
      assert.equal(ms.length, 1);
      assert.ok(ms[0].start < home);
    }
  } finally {
    await browser.close();
  }
}
(async () => {
  fs.mkdirSync(directory, { recursive: true });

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
