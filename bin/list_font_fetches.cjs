#!/usr/bin/env node
// Which font files does each page of a built folder fetch?
//
//   node bin/list_font_fetches.cjs [--dir=_site] [--only=<part of a path>] [--flag=Inter.woff2,Inter-Italic.woff2]
//     [--at-once=6] [--out=.jekyll-cache/font-fetches]
//
// Every page of the folder is opened in Chromium as a first-time visitor, scrolled to its end, and the font files
// it fetched are listed. It asks the browser, so it also sees what no page's text holds: the hollow bullet of a
// nested list, the triangle of a <details> summary, text that a script writes. Pages that fetch a file named in
// --flag (by default the two whole Inter files, which bin/subset_inter.py means to keep off most pages) are
// listed one by one. The folder is served by bin/pages_like_server.cjs and analytics hosts are blocked. A page
// that only forwards the visitor to another address (a meta refresh) is not opened, so no visit follows it.
// Writes report.md and fetches.csv. Exits 0 either way: the list is a finding, not a failure.
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const { startServer } = require("./pages_like_server.cjs");
const lib = require("./site_probe_lib.cjs");

const opt = lib.parseArgs(process.argv.slice(2));
const dir = path.resolve(typeof opt.dir === "string" ? opt.dir : "_site");
const only = typeof opt.only === "string" ? opt.only : "";
const flagged = String(typeof opt.flag === "string" ? opt.flag : "Inter.woff2,Inter-Italic.woff2")
  .split(",")
  .filter(Boolean);
const atOnce = opt["at-once"] === undefined || opt["at-once"] === true ? 6 : Number(opt["at-once"]);
const outDir = path.resolve(typeof opt.out === "string" ? opt.out : path.join(".jekyll-cache", "font-fetches"));

function pagesOf(root) {
  const found = [];
  const walk = (folder) => {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      const full = path.join(folder, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith(".html"))
        found.push(
          "/" +
            path
              .relative(root, full)
              .split(path.sep)
              .join("/")
              .replace(/(^|\/)index\.html$/, "$1")
        );
    }
  };
  walk(root);
  return found.filter((route) => route.includes(only)).sort();
}

async function fontsOf(browser, origin, route) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    ignoreHTTPSErrors: true,
    reducedMotion: "reduce",
    locale: "en-US",
  });
  try {
    await context.addInitScript(() => Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false }));
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setBlockedURLs", { urls: lib.BLOCKED_URLS });
    await page.goto(origin + route, { waitUntil: "load", timeout: 120000 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(600);
    await page.evaluate(async () => {
      const step = Math.max(400, window.innerHeight);
      for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
        window.scrollTo(0, y);
        await new Promise((resolve) => setTimeout(resolve, 40));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(600);
    await page.evaluate(() => document.fonts.ready);
    return await page.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .filter((entry) => /\.(woff2?|ttf|otf)(\?|$)/.test(entry.name))
        .map((entry) => ({ file: new URL(entry.name).pathname.split("/").pop(), bytes: entry.encodedBodySize }))
    );
  } finally {
    await context.close();
  }
}

async function main() {
  const routes = pagesOf(dir);
  if (!routes.length) throw new Error(`No page under ${dir}${only ? ` with "${only}" in its path` : ""}.`);
  fs.mkdirSync(outDir, { recursive: true });
  const server = await startServer({ dir });
  const browser = await chromium.launch({ args: lib.launchArgs("hardware") });
  const rows = [];
  try {
    let next = 0;
    const worker = async () => {
      while (next < routes.length) {
        const route = routes[next++];
        const file = path.join(dir, route.endsWith("/") || route === "/" ? `${route}index.html` : route);
        const forward = fs.readFileSync(file, "utf8").match(/http-equiv=["']refresh["'][^>]*url=([^"'>\s]+)/i);
        if (forward) {
          rows.push({ route, fonts: [], forwards: forward[1] });
          continue;
        }
        try {
          rows.push({ route, fonts: await fontsOf(browser, server.origin, route) });
        } catch (error) {
          rows.push({ route, fonts: [], failed: String(error.message || error).split("\n")[0] });
        }
      }
    };
    await Promise.all(Array.from({ length: Math.max(1, Math.min(atOnce, routes.length)) }, worker));
  } finally {
    await browser.close();
    await server.close();
  }
  rows.sort((a, b) => a.route.localeCompare(b.route));
  const files = new Map();
  for (const row of rows) for (const font of row.fonts) files.set(font.file, { pages: (files.get(font.file)?.pages || 0) + 1, bytes: font.bytes });
  const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;
  const total = (row) => row.fonts.reduce((sum, font) => sum + font.bytes, 0);
  const forwards = rows.filter((row) => row.forwards);
  const totals = rows.filter((row) => !row.failed && !row.forwards).map(total);
  const withFlag = rows.filter((row) => row.fonts.some((font) => flagged.includes(font.file)));
  const failed = rows.filter((row) => row.failed);
  const md = [
    "# Font files fetched, page by page",
    "",
    `${rows.length} pages under \`${dir}\`. ${rows.length - forwards.length} were opened as a first visit in Chromium ${browser.version()} at 1440 by 1000 and scrolled to their end; ${forwards.length} only forward the visitor to another address and were not opened.`,
    "",
    "| Font file | Size | Pages that fetch it |",
    "| --- | --- | --- |",
    ...[...files.entries()]
      .sort((a, b) => b[1].pages - a[1].pages || a[0].localeCompare(b[0]))
      .map(([file, info]) => `| \`${file}\` | ${kb(info.bytes)} | ${info.pages} |`),
    "",
    `Fonts fetched by a page: ${kb(lib.median(totals))} at the median, ${kb(Math.min(...totals))} to ${kb(Math.max(...totals))}.`,
    "",
    `${withFlag.length} of ${rows.length} pages fetch ${flagged.map((file) => `\`${file}\``).join(" or ")}${withFlag.length ? ":" : "."}`,
    ...withFlag.map((row) => `- \`${row.route}\`: ${row.fonts.map((font) => font.file).join(", ")}`),
    ...(failed.length ? ["", `${failed.length} page(s) could not be opened:`, ...failed.map((row) => `- \`${row.route}\`: ${row.failed}`)] : []),
    "",
  ];
  fs.writeFileSync(path.join(outDir, "report.md"), md.join("\n"));
  fs.writeFileSync(
    path.join(outDir, "fetches.csv"),
    ["page,font_file,bytes", ...rows.flatMap((row) => row.fonts.map((font) => `${row.route},${font.file},${font.bytes}`))].join("\n") + "\n"
  );
  console.log(md.join("\n"));
  console.log(`Wrote ${path.relative(process.cwd(), outDir)}/report.md`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
