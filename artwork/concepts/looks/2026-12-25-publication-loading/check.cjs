// Run from the checkout root. See README.md for build locations.
const fs = require("node:fs");
const path = require("node:path");
const { chromium, webkit } = require("playwright");
const useWebkit = process.argv.includes("--webkit");
const { PNG } = require("pngjs");
const { startServer } = require(path.resolve("bin/pages_like_server.cjs"));
const { BLOCKED_URLS } = require(path.resolve("bin/site_probe_lib.cjs"));
const { preparePage, stabilizeVisuals } = require(path.resolve("test/visual/helpers.js"));
const base = ".jekyll-cache/paint-visit";
const built = ".jekyll-cache/preview-built";
const out = ".jekyll-cache/visual-qa/preview";
const home = process.argv.includes("--home");
const uri = home ? "/al-folio/" : "/al-folio/publications/";
const template = built + (home ? "/index.html" : "/publications/index.html");
const css = "/al-folio/assets/css/papers.css";
const compare = process.argv.includes("--parity");
const reps = Number(process.env.REPS || 8);
if ((useWebkit || home) && !compare) throw Error("Use --parity when checking Home or WebKit.");
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const source = fs.readFileSync(template, "utf-8");
  let count = 0;
  const before = source.replace(/<img [^>]*class="preview z-depth-1 rounded"[^>]*>/g, (tag) =>
    tag.replace(/width="\d+" height="\d+"/, () => {
      count++;
      return 'width="100%" height="auto"';
    })
  );
  if (count !== (home ? 3 : 5)) throw Error("Check listing preview dimensions, saw " + count);
  fs.writeFileSync(out + (home ? "/before-home.html" : "/before.html"), before);
  const swaps = {};
  const server = await startServer({
    dir: base,
    port: Number(process.env.VISUAL_PORT || 4237),
    swaps,
    plain: compare || process.argv.includes("--edges"),
  });
  const browser = await (useWebkit ? webkit : chromium).launch();
  const rows = [];
  console.log(server.protocol, browser.version());
  function swap(v) {
    swaps[uri] = path.resolve(v === "before" ? out + (home ? "/before-home.html" : "/before.html") : template);
    swaps[css] = path.resolve(v === "before" ? base + css : built + "/assets/css/papers.css");
  }
  try {
    if (process.argv.includes("--edges")) {
      for (const v of ["before", "after"]) {
        swap(v);
        const p = await browser.newPage({ viewport: { width: 390, height: 800 }, reducedMotion: "reduce" });
        await preparePage(p, "noon");
        const snapshot = () =>
          p.evaluate(() => [
            document.documentElement.scrollWidth - innerWidth,
            ...[".scholar-lens-card", "#tao2026whw"].map((s) => document.querySelector(s)?.getBoundingClientRect().top),
          ]);
        const partial = fs.readFileSync(swaps[uri], "utf8").split('<input type="text" id="bibsearch"');
        if (partial.length !== 2) throw Error("expected filter");
        const stream = out + "/partial-" + v + ".html";
        fs.writeFileSync(stream, partial[0]);
        swaps[uri] = path.resolve(stream);
        await p.goto(server.origin + uri);
        await p.evaluate(() => document.fonts.ready);
        const early = await snapshot();
        await p.screenshot({ path: out + "/partial-" + v + ".png" });
        swap(v);
        await p.route("**/assets/img/publication_preview/**", (route) => route.abort());
        await p.goto(server.origin + uri);
        await p.evaluate(() => document.fonts.ready);
        const blocked = await snapshot();
        await p.locator("#bibsearch").fill("no-such-paper-title");
        await p.waitForTimeout(500);
        const noMatches = await snapshot();
        await p.locator("#bibsearch").fill("");
        await p.locator("[data-publication-view-button=constellation]").click();
        await p.waitForTimeout(450);
        const graph = await snapshot();
        await p.close();
        const nojs = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 390, height: 800 } });
        await preparePage(nojs);
        await nojs.goto(server.origin + uri);
        await nojs.evaluate(() => document.fonts.ready);
        const plain = await nojs.evaluate(() => [
          document.documentElement.scrollWidth - innerWidth,
          document.querySelectorAll(".publication-figure img").length,
          document.querySelector(".scholar-lens-card").getBoundingClientRect().top,
        ]);
        await nojs.close();
        rows.push({ v, early, blocked, noMatches, graph, plain });
        console.log(JSON.stringify(rows.at(-1)));
      }
    } else if (compare) {
      for (const [width, height] of useWebkit
        ? [[390, 1000]]
        : [
            [390, 1000],
            [768, 1024],
            [1280, 800],
            [1440, 1000],
          ])
        for (const look of ["noon", "evening"]) {
          const frames = [],
            layout = [],
            errors = [];
          for (const v of ["before", "after"]) {
            swap(v);
            const p = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
            await preparePage(p, look);
            p.on("pageerror", (e) => errors.push(e.message));
            await p.goto(server.origin + uri, { waitUntil: "load" });
            await p.evaluate(() => document.fonts.ready);
            await stabilizeVisuals(p);
            if (home) {
              await p.locator(".publication-figure img").first().scrollIntoViewIfNeeded();
              await p.evaluate(() => Promise.all([...document.querySelectorAll(".publication-figure img")].map((el) => el.decode().catch(() => {}))));
            }
            await p.waitForTimeout(300);
            layout.push(
              await p.evaluate(
                (isHome) => [
                  document.documentElement.scrollHeight,
                  document.documentElement.scrollWidth - innerWidth,
                  ...(isHome
                    ? [...document.querySelectorAll(".publication-figure img")].map((el) => [el.offsetWidth, el.offsetHeight])
                    : [".scholar-lens-card", "#tao2026whw", ".publication-figure img"].map(
                        (s) => document.querySelector(s).getBoundingClientRect().top
                      )),
                ],
                home
              )
            );
            frames.push(
              PNG.sync.read(
                await (home ? p.locator(".publications").first() : p).screenshot({
                  path: out + "/" + (home ? "home-" : useWebkit ? "webkit-" : "") + width + "-" + look + "-" + v + ".png",
                  animations: "disabled",
                })
              ).data
            );
            await p.close();
          }
          let diff = 0;
          for (let i = 0; i < frames[0].length; i += 4) if (frames[0].readUInt32BE(i) !== frames[1].readUInt32BE(i)) diff++;
          rows.push({ width, height, look, diff, layout, errors });
          console.log(JSON.stringify(rows.at(-1)));
        }
    } else {
      for (let i = 0; i < reps; i++)
        for (const v of i % 2 ? ["after", "before"] : ["before", "after"]) {
          swap(v);
          const page = await browser.newPage({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 800 } });
          const errors = [];
          page.on("pageerror", (e) => errors.push(e.message));
          page.on("response", (r) => {
            if (r.status() >= 400 && r.url().startsWith(server.origin)) errors.push(r.status() + " " + new URL(r.url()).pathname);
          });
          const c = await page.context().newCDPSession(page);
          await c.send("Network.enable");
          await c.send("Network.setBlockedURLs", { urls: BLOCKED_URLS });
          await c.send("Network.emulateNetworkConditions", { offline: false, latency: 40, downloadThroughput: 1250000, uploadThroughput: 625000 });
          await c.send("Emulation.setCPUThrottlingRate", { rate: 3 });
          await page.addInitScript(() => {
            localStorage.setItem("theme", "noon");
            window.shifts = [];
            new PerformanceObserver((l) => {
              for (const e of l.getEntries())
                if (!e.hadRecentInput)
                  window.shifts.push({
                    time: Math.round(e.startTime),
                    score: +e.value.toFixed(5),
                    nodes: e.sources.map((s) => [
                      s.node?.id || s.node?.className || s.node?.nodeName,
                      Math.round(s.previousRect.y),
                      Math.round(s.currentRect.y),
                    ]),
                  });
            }).observe({ type: "layout-shift", buffered: true });
          });
          await page.goto(server.origin + uri, { waitUntil: "load" });
          await page.evaluate(() => document.fonts.ready);
          await page.waitForTimeout(600);
          const data = await page.evaluate(() => ({
            shifts: window.shifts,
            score: +window.shifts.reduce((s, e) => s + e.score, 0).toFixed(5),
            fcp: performance.getEntriesByName("first-contentful-paint")[0]?.startTime,
            overflow: document.documentElement.scrollWidth - innerWidth,
            firstPaper: document.querySelector("#tao2026whw").getBoundingClientRect().top,
          }));
          rows.push({ i, v, ...data, errors });
          console.log(JSON.stringify(rows.at(-1)));
          await page.close();
        }
    }
  } finally {
    fs.writeFileSync(
      out +
        (process.argv.includes("--edges")
          ? "/edges.json"
          : compare
            ? home
              ? "/home.json"
              : useWebkit
                ? "/webkit.json"
                : "/parity.json"
            : "/visits.json"),
      JSON.stringify(rows, null, 2) + "\n"
    );
    await browser.close();
    await server.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
