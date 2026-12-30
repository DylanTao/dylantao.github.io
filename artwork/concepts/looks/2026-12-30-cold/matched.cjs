// Launch from portfolio root, or pass SITE_ROOT. Only localhost requests. No WebGL.
const fs = require("node:fs");
const { chromium } = require("node:module").createRequire((process.env.SITE_ROOT || process.cwd()) + "/package.json")("playwright");
const pub = "http://127.0.0.1:8080/publications/?cinematic=live";
const results = [];
async function trial(browser, width, dpr, mode, html) {
  const height = width === 390 ? 800 : 1000;
  const ctx = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: dpr,
    serviceWorkers: "block",
  });
  try {
    const page = await ctx.newPage(),
      c = await ctx.newCDPSession(page);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => {
      window.seen = { cls: 0, lcp: 0 };
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) {
          if (!e.hadRecentInput) seen.cls += e.value;
        }
      }).observe({ type: "layout-shift", buffered: true });
      new PerformanceObserver((l) => {
        const last = l.getEntries().at(-1);
        seen.lcp = last.startTime;
        seen.hero = (last.element?.outerHTML || "").slice(0, 100);
      }).observe({ type: "largest-contentful-paint", buffered: true });
    });
    let body = html;
    if (mode !== "old") {
      body = body
        .replace(/<script\b[^>]*src="\/assets\/(?:vendor\/gsap\/|js\/cinematic\.js)[^>]*><\/script>/g, "")
        .replace("post publications-page cinematic", "post publications-page");
    }
    if (mode === "both") {
      const img = "/assets/img/publication_preview/breaking-the-mold";
      const src = 'src="' + img + '.png"';
      body = body.replaceAll(src, src + ' srcset="' + img + "-480.webp 480w, " + img + "-800.webp 800w, " + img + '.png 1200w" sizes="240px"');
    }
    await page.route(pub, (route) =>
      route.fulfill({
        status: 200,
        contentType: "text/html; charset=utf-8",
        body,
      })
    );
    await c.send("Network.enable");
    await c.send("Network.setBlockedURLs", {
      urls: ["https:*", "http://www.*", "http://analytics.*"],
    });
    await c.send("Network.setCacheDisabled", { cacheDisabled: true });
    await c.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 40,
      downloadThroughput: 1250000,
      uploadThroughput: 625000,
      connectionType: "cellular4g",
    });
    await c.send("Emulation.setCPUThrottlingRate", { rate: 3 });
    await page.goto(pub, { waitUntil: "load", timeout: 30000 });
    await page.locator(".publication-workshop img").evaluate((el) => el.decode());
    const data = await page.evaluate(async () => {
      await document.fonts.ready;
      const nav = performance.getEntriesByType("navigation")[0],
        resources = performance.getEntriesByType("resource").filter((r) => /breaking-the-mold|gsap|cinematic\.js/.test(r.name));
      const box = (el) => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return [x, y, width, height];
      };
      return {
        ...seen,
        live: document.documentElement.classList.contains("cinematic-live"),
        triggers: window.ScrollTrigger?.getAll().length ?? null,
        targets: document.querySelectorAll(
          "[data-count-up], [data-case-scroll], [data-project-card-grid], .project-case-hero, .project-case-page, .home-page, .blog-post"
        ).length,
        bytes: resources.reduce((s, r) => s + r.encodedBodySize, 0),
        req: resources.map((r) => [new URL(r.name).pathname, r.encodedBodySize, r.decodedBodySize]),
        img: box(document.querySelector(".publication-workshop img")),
        aside: box(document.querySelector(".publication-workshop")),
        content: document.documentElement.scrollHeight,
        fcp: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime),
        dcl: Math.round(nav.domContentLoadedEventEnd),
        load: Math.round(nav.loadEventEnd),
      };
    });
    const id = [mode, width, dpr].join("-");
    await page.locator(".publication-workshop img").screenshot({ path: id + ".png", animations: "disabled" });
    results.push({ width, dpr, mode, errors, ...data });
    console.log(id, data.bytes, data.live, data.triggers, data.targets, data.img, data.lcp, data.dcl, errors);
    fs.writeFileSync("matched.json", JSON.stringify(results, null, 2));
  } finally {
    await ctx.close();
  }
}
(async () => {
  const browser = await chromium.launch({
    args: ["--disable-gpu", "--disable-webgl"],
  });
  try {
    const html = reference(await (await fetch(pub)).text());
    if (masked(html)) throw new Error("Check pre-change markup in reference build");
    for (const [width, dpr, modes] of [
      [390, 1, ["old", "trim", "both"]],
      [1440, 1, ["both", "trim", "old"]],
      [390, 2, ["both", "old"]],
      [1440, 2, ["old", "both"]],
    ]) {
      for (const mode of modes) await trial(browser, width, dpr, mode, html);
    }
  } finally {
    await browser.close();
  }
})();
function masked(html) {
  return !html.includes("post publications-page cinematic") || !html.includes("/js/cinematic.js");
}
// Restore the exact former publication-only opt-in when rerunning against the trimmed page.
function reference(html) {
  if (html.includes("post publications-page cinematic")) return html;
  const marker = '<script defer src="/assets/js/wall-of-rejection.js';
  if (!html.includes(marker) || !html.includes("post publications-page")) throw new Error("Check publication markup");
  const scripts = [
    '<script defer src="/assets/vendor/gsap/3.15.0/gsap.min.js"></script>',
    '<script defer src="/assets/vendor/gsap/3.15.0/ScrollTrigger.min.js"></script>',
    '<script defer src="/assets/js/cinematic.js?v=8fbd6565ae1477244e27471773ab88e8" type="text/javascript"></script>',
  ];
  return html.replace(marker, scripts.join("\n") + "\n" + marker).replace("post publications-page", "post publications-page cinematic");
}
