// Run from the repository root against a production build in .jekyll-cache/paint-visit/al-folio.
const path = require("node:path");
const fs = require("node:fs");
const { chromium } = require("playwright");
const { startServer } = require(path.resolve("bin/pages_like_server.cjs"));
const { BLOCKED_URLS, launchArgs } = require(path.resolve("bin/site_probe_lib.cjs"));
const base = ".jekyll-cache/paint-visit";
const out = ".jekyll-cache/visual-qa/paint";
const paths = {
  cv: "/cv/",
  projects: "/projects/",
  publications: "/publications/",
  blog: "/blog/",
  post: "/blog/2026/specialists-generalists-ai-distributed-cognition/",
  home: "/",
};
const routes = (process.env.ROUTES || "projects,cv,publications").split(",");
const variants = (process.env.VARIANTS || "base,group,move,low").split(",");
const count = Number(process.env.REPS || 1);
const tag = process.env.TAG || "pilot";
const fmt = process.env.PARITY === "1";
function candidate(source, variant) {
  if (variant === "base") return source;
  const group = source.match(/<style>\s*@view-transition[\s\S]*?<\/script>/)?.[0];
  if (!group) return source;
  if (variant === "group") {
    const cv = source.match(/<link rel="stylesheet" href="[^"]*al-folio-cv\.css[^"]*">/)?.[0] || "";
    const theme = source.match(/<script src="[^"]*theme\.js[^"]*"><\/script>/)[0];
    source = source.replace(cv, "").replace(theme, "").replace(group, [cv, theme, group].join(" "));
  }
  if (["move", "low"].includes(variant))
    source = source.replace(group, "").replace(/<link rel="stylesheet" href="[^"]*tailwind\.css/, (m) => group + " " + m);
  if (variant === "low") source = source.replaceAll(/<link rel="preload" as="style"/g, '<link fetchpriority="low" rel="preload" as="style"');
  return source;
}
(async () => {
  const swaps = {};
  fs.mkdirSync(out, { recursive: true });
  for (const r of routes) {
    const source = fs.readFileSync(base + "/al-folio" + paths[r] + "index.html", "utf8");
    for (const v of variants) fs.writeFileSync(out + "/" + r + "-" + v + ".html", candidate(source, v));
  }
  const server = await startServer({ dir: base, port: Number(process.env.VISUAL_PORT || 4237), swaps });
  const browser = await chromium.launch({ args: launchArgs("hardware") });
  const rows = [];
  console.log("platform", server.protocol, browser.version());
  try {
    for (let i = 0; i < count; i++)
      for (const [j, r] of routes.entries())
        for (const v of (i + j) % 2 ? [...variants].reverse() : variants) {
          const uri = "/al-folio" + paths[r];
          swaps[uri] = path.resolve(out, r + "-" + v + ".html");
          const width = Number(process.env.WIDTH || 1280);
          const page = await browser.newPage({
            ignoreHTTPSErrors: true,
            viewport: { width, height: 800 },
            reducedMotion: fmt ? "reduce" : "no-preference",
          });
          const c = await page.context().newCDPSession(page);
          const errors = [];
          page.on("pageerror", (e) => errors.push(e.message));
          page.on("response", (resp) => {
            if (resp.status() >= 400 && resp.url().startsWith(server.origin)) errors.push(resp.status() + " " + new URL(resp.url()).pathname);
          });
          await c.send("Network.enable");
          await c.send("Network.setBlockedURLs", { urls: BLOCKED_URLS });
          if (!fmt) {
            await c.send("Network.emulateNetworkConditions", { offline: false, latency: 40, downloadThroughput: 1250000, uploadThroughput: 625000 });
            await c.send("Emulation.setCPUThrottlingRate", { rate: 3 });
          }
          await page.addInitScript(() => {
            localStorage.setItem("theme", "noon");
            window.shifts = 0;
            new PerformanceObserver((l) => {
              for (const e of l.getEntries()) if (!e.hadRecentInput) window.shifts += e.value;
            }).observe({ type: "layout-shift", buffered: true });
          });
          await page.goto(server.origin + uri, { waitUntil: "commit" });
          await page.waitForFunction(() => performance.getEntriesByName("first-contentful-paint").length > 0);
          await page.evaluate(() => document.fonts.ready);
          await page.waitForTimeout(fmt ? 620 : 300);
          const row = await page.evaluate(() => {
            const marks = performance.getEntriesByType("resource");
            const paints = performance.getEntriesByType("paint").map((x) => x.startTime);
            const pick = (name, mark) => Math.round(marks.find((x) => x.name.includes(name))?.[mark] || 0);
            return {
              fp: paints[0],
              fcp: paints[1],
              themeStart: pick("/theme.js", "startTime"),
              themeEnd: pick("/theme.js", "responseEnd"),
              css: pick("finishes.css", "responseEnd"),
              inter: pick("/Inter-Latin.woff2", "responseEnd"),
              icons: pick("site-icons.css", "responseEnd"),
              cls: +window.shifts.toFixed(4),
              height: document.documentElement.scrollHeight,
              overflow: document.documentElement.scrollWidth - window.innerWidth,
              theme: document.documentElement.getAttribute("data-theme"),
              h1: document.querySelector("h1")?.offsetHeight,
              order: [...document.querySelectorAll("head script")]
                .filter((s) => s.textContent.includes("pagereveal") || s.src.includes("theme.js"))
                .map((s) => (s.src ? "theme" : "hook"))
                .join("/"),
            };
          });
          const result = { r, i, v, width, ...row, errors };
          console.log(JSON.stringify(result));
          rows.push(result);
          fs.writeFileSync(out + "/" + tag + ".json", JSON.stringify(rows, null, 2));
          if (fmt) await page.screenshot({ path: out + "/" + tag + "-" + r + "-" + v + ".png", animations: "disabled" });
          await page.close();
        }
  } finally {
    await browser.close();
    await server.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
