// node bin/find_layout_jumps.cjs [--dir=_site | --base=https://host] [--routes=home,post,blog,publications,cv,project]
//   [--sizes=1440x1000,390x844] [--look=<id>] [--cpu=1] [--seconds=4] [--block=substring,substring] [--out=<dir>]
//
// Says why a page jumps while it loads. bin/measure_first_seconds.cjs shows that a jump happened and when;
// this names what moved, how far, and what changed size just before. It is a diagnosis, not a timing: it reads
// every element's box on each frame, which a visitor's browser does not do.
//
// For each page and screen size it loads the page as a visitor on the slowed connection the other tool uses
// (10 Mbit/s down, 5 up, 40 ms a request), and records:
//   jumps    the browser's own layout-shift entries, with how far each named element moved
//   origin   the elements that changed size in the 120 ms before a jump, deepest first. The deepest one is
//            usually the cause: something appeared, or a script un-hid it.
//   top bar  the fixed bar's height beside the top padding the stylesheet gives the page. When they differ,
//            assets/js/progress-bar.js corrects the padding 50 ms after load and the whole page moves by the
//            difference. (December 10, 2026: 57 px against a bar of 60 px, and 70 px under 768 px wide.)
//
// --block leaves out requests whose address contains a substring, to test whether a script causes a jump.
// --look opens the page in one of the site's looks (?look=<id>), because a look can change the bar's height.
// Writes <out>/jumps.md and jumps.json; the default <out> is .jekyll-cache/layout-jumps.
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const { startServer } = require("./pages_like_server.cjs");
const lib = require("./site_probe_lib.cjs");

const opt = lib.parseArgs(process.argv.slice(2));
const text = (name, fallback) => (typeof opt[name] === "string" ? opt[name] : fallback);
const routeIds = text("routes", Object.keys(lib.ROUTES).join(",")).split(",").filter(Boolean);
const sizes = text("sizes", "1440x1000,390x844")
  .split(",")
  .filter(Boolean)
  .map((s) => s.split("x").map(Number));
const look = text("look", "");
const cpu = Number(text("cpu", "1"));
const seconds = Number(text("seconds", "4"));
const block = text("block", "").split(",").filter(Boolean);
const outDir = path.resolve(text("out", path.join(".jekyll-cache", "layout-jumps")));

// Runs in the page before any of its scripts.
function install({ themeMode, watchSeconds }) {
  Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false });
  if (window.top !== window) return;
  try {
    sessionStorage.setItem("theme", themeMode);
    sessionStorage.setItem("theme-manual", "true");
  } catch {}
  const describe = (node) => {
    if (!node || node.nodeType !== 1) return null;
    const cls = typeof node.className === "string" ? node.className.trim().split(/\s+/).filter(Boolean).slice(0, 3).join(".") : "";
    return `${node.tagName.toLowerCase()}${node.id ? `#${node.id}` : ""}${cls ? `.${cls}` : ""}`;
  };
  const d = (window.__layoutJumps = { shifts: [], sizes: [], marks: {}, bar: null });
  const box = (r) => [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)];
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (e.hadRecentInput) continue;
        d.shifts.push({
          t: Math.round(e.startTime),
          value: Number(e.value.toFixed(4)),
          sources: (e.sources || []).map((s) => ({
            node: describe(s.node),
            dx: Math.round(s.currentRect.x - s.previousRect.x),
            dy: Math.round(s.currentRect.y - s.previousRect.y),
            from: box(s.previousRect),
            to: box(s.currentRect),
          })),
        });
      }
    }).observe({ type: "layout-shift", buffered: true });
  } catch {}
  const readBar = () => {
    const bar = document.getElementById("navbar");
    if (!bar || !document.body) return null;
    const s = getComputedStyle(bar);
    return {
      bar: Number((bar.getBoundingClientRect().height + (parseFloat(s.marginTop) || 0) + (parseFloat(s.marginBottom) || 0)).toFixed(2)),
      padding: Number(parseFloat(getComputedStyle(document.body).paddingTop).toFixed(2)),
      setByScript: document.body.style.paddingTop || null,
    };
  };
  // The stylesheet's own padding: read when the document is parsed, before the script that corrects it runs.
  document.addEventListener("DOMContentLoaded", () => {
    d.marks.domContentLoaded = Math.round(performance.now());
    d.bar = { atParse: readBar() };
  });
  window.addEventListener("load", () => {
    d.marks.load = Math.round(performance.now());
    setTimeout(() => {
      if (d.bar) d.bar.afterLoad = readBar();
    }, 400);
  });
  const seen = new Map();
  const depthOf = (node) => {
    let n = 0;
    for (let p = node; p && p !== document.body; p = p.parentElement) n++;
    return n;
  };
  const sample = () => {
    const now = Math.round(performance.now());
    if (document.body) {
      for (const node of document.body.querySelectorAll("*")) {
        const depth = depthOf(node);
        if (depth > 9) continue;
        const r = node.getBoundingClientRect();
        const h = Math.round(r.height);
        const w = Math.round(r.width);
        const before = seen.get(node);
        const inView = r.top <= window.innerHeight * 1.6 && r.bottom >= -200;
        if (before && inView && (Math.abs(before.h - h) >= 3 || Math.abs(before.w - w) >= 12))
          d.sizes.push({ t: now, node: describe(node), depth, top: Math.round(r.top), h0: before.h, h1: h, w0: before.w, w1: w });
        seen.set(node, { h, w });
      }
    }
    if (now < watchSeconds * 1000) requestAnimationFrame(sample);
  };
  requestAnimationFrame(sample);
}

/** The size changes that came just before a jump, deepest first. */
function originsOf(shift, sizeChanges) {
  return sizeChanges
    .filter((z) => z.t >= shift.t - 120 && z.t <= shift.t + 40)
    .sort((a, b) => b.depth - a.depth || a.t - b.t)
    .slice(0, 6);
}

(async () => {
  let server = null;
  let base = typeof opt.base === "string" ? opt.base.replace(/\/$/, "") : null;
  if (!base) {
    server = await startServer({ dir: text("dir", "_site") });
    base = server.origin;
  }
  const browser = await chromium.launch({ args: lib.launchArgs("hardware") });
  const rows = [];
  try {
    for (const id of routeIds) {
      const route = lib.ROUTES[id];
      if (!route) throw new Error(`Unknown route "${id}". Known: ${Object.keys(lib.ROUTES).join(", ")}`);
      for (const [width, height] of sizes) {
        const context = await browser.newContext({
          viewport: { width, height },
          deviceScaleFactor: 1,
          ignoreHTTPSErrors: true,
          isMobile: width < 500,
          hasTouch: width < 500,
          locale: "en-US",
          timezoneId: "America/Los_Angeles",
        });
        await context.addInitScript(install, { themeMode: "noon", watchSeconds: seconds });
        const page = await context.newPage();
        const cdp = await context.newCDPSession(page);
        await cdp.send("Network.enable");
        await cdp.send("Network.setBlockedURLs", { urls: [...lib.BLOCKED_URLS, ...block.map((b) => `*${b}*`)] });
        await cdp.send("Network.emulateNetworkConditions", {
          offline: false,
          latency: 40,
          downloadThroughput: (10 * 1e6) / 8,
          uploadThroughput: (5 * 1e6) / 8,
        });
        if (cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
        await page.goto(base + route.path + (look ? `?look=${encodeURIComponent(look)}` : ""), { waitUntil: "commit", timeout: 120000 });
        await page.waitForTimeout(seconds * 1000 + 600);
        const d = await page.evaluate(() => window.__layoutJumps);
        await context.close();
        const jumps = d.shifts.filter((s) => s.value >= 0.0005).map((s) => ({ ...s, origins: originsOf(s, d.sizes) }));
        const total = d.shifts.reduce((a, s) => a + s.value, 0);
        const bar = d.bar?.atParse || null;
        const after = d.bar?.afterLoad || null;
        const drop = bar && after ? Number((after.padding - bar.padding).toFixed(2)) : null;
        rows.push({ id, label: route.label, path: route.path, width, height, total, jumps, marks: d.marks, bar, after, drop });
        console.log(
          `${route.label}, ${width} by ${height}: layout shift ${total.toFixed(4)} in ${jumps.length} jumps; top bar ${bar ? `${bar.bar} px, stylesheet padding ${bar.padding} px, page drops ${drop} px after load` : "not read"}`
        );
      }
    }
  } finally {
    await browser.close();
    if (server) await server.close();
  }

  const md = [
    "# What jumps while each page loads",
    "",
    `10 Mbit/s down, 5 up, 40 ms a request${cpu > 1 ? `, processor slowed ${cpu} times` : ""}${look ? `, look \`${look}\`` : ""}${block.length ? `, without ${block.map((b) => `\`${b}\``).join(", ")}` : ""}. ` +
      `Source: ${server ? "built folder served locally" : base}. Watched for ${seconds} s. One load each: a jump that depends on timing can differ between loads.`,
    "",
    "| Page | Screen | Layout shift | Jumps | Top bar | Stylesheet's top padding | Page drops after load |",
    "| --- | --- | --- | --- | --- | --- | --- |",
  ];
  for (const r of rows)
    md.push(
      `| ${r.label} | ${r.width} by ${r.height} | ${r.total.toFixed(4)} | ${r.jumps.length} | ${r.bar ? `${r.bar.bar} px` : "n/a"} | ${r.bar ? `${r.bar.padding} px` : "n/a"} | ${r.drop === null ? "n/a" : `${r.drop} px`} |`
    );
  md.push("", "## Each jump", "");
  for (const r of rows) {
    if (!r.jumps.length) continue;
    md.push(`### ${r.label}, ${r.width} by ${r.height}`, "");
    for (const j of r.jumps) {
      md.push(
        `- **${j.value} at ${(j.t / 1000).toFixed(2)} s.** Moved: ${j.sources.map((s) => `\`${s.node}\` ${s.dx || s.dy ? `by ${s.dx}, ${s.dy} px` : "resized"}`).join("; ") || "not named"}.`
      );
      if (j.origins.length)
        md.push(
          `  Changed size just before: ${j.origins.map((z) => `\`${z.node}\` ${z.w0} by ${z.h0} to ${z.w1} by ${z.h1} px at ${(z.t / 1000).toFixed(2)} s`).join("; ")}.`
        );
    }
    md.push("");
  }
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "jumps.md"), md.join("\n") + "\n");
  fs.writeFileSync(
    path.join(outDir, "jumps.json"),
    JSON.stringify(
      { conditions: { cpu, look: look || null, block, seconds, source: server ? "built folder" : base, measuredAt: new Date().toISOString() }, rows },
      null,
      1
    )
  );
  console.log(`\nWrote ${path.relative(process.cwd(), outDir)}/jumps.md and jumps.json`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
