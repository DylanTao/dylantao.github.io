// node bin/measure_css_coverage.cjs [--dir=_site | --base=https://host] [--routes=home,post,blog,publications,cv,project]
//   [--out=.jekyll-cache/css-coverage] [--top=14]
//
// How much of each stylesheet a kind of page uses (docs/todo.md, step Y2). For every page it opens four
// states (1440x1000 and a 390x844 phone, each in the noon and the evening palette), scrolls to the end so
// that late sections mount, and asks Chromium which style rules matched an element. A rule counts as used
// when it matched in any of the four states.
//
// Read the numbers as a floor, not as what could be deleted: a rule for hover, focus, an open menu, a
// class a script adds later, or another look is unused here and still needed. What the table can decide
// is whether rules that belong to another kind of page (the home page's rules on a blog post) are a
// large share. The "family" of a rule is the first class name in its selector up to its first hyphen.
//
// Writes <out>/coverage.json, <out>/coverage.md and <out>/families.csv, and prints the table.
// With --dir (the default) it serves the built folder itself (bin/pages_like_server.cjs), so no visit
// reaches the live site. Build as the deploy does first, or the stylesheet is not the one visitors get.
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const { startServer } = require("./pages_like_server.cjs");
const { ROUTES, BLOCKED_URLS, launchArgs, parseArgs, unionRanges, familiesByUse } = require("./site_probe_lib.cjs");

const opt = parseArgs(process.argv.slice(2));
const routeIds = String(opt.routes || Object.keys(ROUTES).join(","))
  .split(",")
  .filter(Boolean);
const outDir = path.resolve(opt.out || path.join(".jekyll-cache", "css-coverage"));
const top = Number(opt.top || 14);

const STATES = [
  { id: "desktop-noon", viewport: { width: 1440, height: 1000 }, mode: "noon" },
  { id: "desktop-evening", viewport: { width: 1440, height: 1000 }, mode: "evening" },
  { id: "phone-noon", viewport: { width: 390, height: 844 }, mode: "noon", phone: true },
  { id: "phone-evening", viewport: { width: 390, height: 844 }, mode: "evening", phone: true },
];

async function visit(browser, url, state) {
  const context = await browser.newContext({
    viewport: state.viewport,
    deviceScaleFactor: 1,
    isMobile: Boolean(state.phone),
    hasTouch: Boolean(state.phone),
    ignoreHTTPSErrors: true,
    locale: "en-US",
    timezoneId: "America/Los_Angeles",
  });
  await context.addInitScript((mode) => {
    Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false });
    try {
      sessionStorage.setItem("theme", mode);
      sessionStorage.setItem("theme-manual", "true");
    } catch {}
  }, state.mode);
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setBlockedURLs", { urls: BLOCKED_URLS });
  await page.coverage.startCSSCoverage({ resetOnNavigation: false });
  await page.goto(url, { waitUntil: "load", timeout: 120000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1500);
  // Scroll to the end in screen-high steps, then back, so sections that mount on approach are counted.
  await page.evaluate(async () => {
    const pause = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let y = 0; y < document.documentElement.scrollHeight; y += Math.round(innerHeight * 0.9)) {
      scrollTo(0, y);
      await pause(120);
    }
    scrollTo(0, document.documentElement.scrollHeight);
    await pause(400);
    scrollTo(0, 0);
    await pause(300);
  });
  const sheets = await page.coverage.stopCSSCoverage();
  const transfer = await page.evaluate(() =>
    Object.fromEntries(
      performance
        .getEntriesByType("resource")
        .filter((r) => /\.css(\?|$)/.test(r.name) || r.initiatorType === "css")
        .map((r) => [r.name, { encoded: r.encodedBodySize, decoded: r.decodedBodySize, blocking: r.renderBlockingStatus || null }])
    )
  );
  await context.close();
  return { sheets, transfer };
}

const kb = (bytes) => (bytes / 1024).toFixed(1);
const pct = (part, whole) => (whole ? `${Math.round((100 * part) / whole)}%` : "n/a");

(async () => {
  let server = null;
  let base = opt.base ? String(opt.base).replace(/\/$/, "") : null;
  if (!base) {
    server = await startServer({ dir: opt.dir || "_site" });
    base = server.origin;
  }
  const browser = await chromium.launch({ args: launchArgs("hardware") });
  const pages = [];
  try {
    for (const id of routeIds) {
      const route = ROUTES[id];
      if (!route) throw new Error(`Unknown route "${id}". Known: ${Object.keys(ROUTES).join(", ")}`);
      const bySheet = new Map(); // name -> { text, ranges, encoded, blocking }
      for (const state of STATES) {
        const { sheets, transfer } = await visit(browser, base + route.path, state);
        for (const sheet of sheets) {
          if (!sheet.url || sheet.url.startsWith("data:")) continue;
          const name = sheet.url.replace(base, "").replace(/\?.*$/, "");
          const entry = bySheet.get(name) || { text: sheet.text, ranges: [], encoded: null, blocking: null };
          entry.ranges.push(...sheet.ranges);
          const t = transfer[sheet.url];
          if (t) {
            entry.encoded = t.encoded || entry.encoded;
            entry.blocking = t.blocking || entry.blocking;
          }
          bySheet.set(name, entry);
        }
      }
      const sheets = [...bySheet.entries()].map(([name, entry]) => {
        const used = unionRanges(entry.ranges);
        const total = Buffer.byteLength(entry.text);
        const usedBytes = used.reduce((sum, r) => sum + Buffer.byteLength(entry.text.slice(r.start, r.end)), 0);
        const families = name.endsWith("/main.css") ? familiesByUse(entry.text, used) : null;
        return { name, total, used: usedBytes, encoded: entry.encoded, blocking: entry.blocking, families };
      });
      sheets.sort((a, b) => b.total - a.total);
      pages.push({ id, label: route.label, path: route.path, sheets });
      const main = sheets.find((s) => s.name.endsWith("/main.css"));
      const all = sheets.reduce((a, s) => ({ total: a.total + s.total, used: a.used + s.used }), { total: 0, used: 0 });
      console.log(
        `${route.label}: main.css ${main ? `${kb(main.used)} of ${kb(main.total)} KB used (${pct(main.used, main.total)})` : "not linked"}; ` +
          `all ${sheets.length} sheets ${kb(all.used)} of ${kb(all.total)} KB (${pct(all.used, all.total)})`
      );
    }
  } finally {
    await browser.close();
    if (server) await server.close();
  }

  // Which families of main.css does each page use, and which only other pages use?
  const familyNames = new Set();
  for (const page of pages) {
    const f = page.sheets.find((s) => s.name.endsWith("/main.css"))?.families;
    if (!f) continue;
    for (const k of f.used.keys()) familyNames.add(k);
    for (const k of f.unused.keys()) familyNames.add(k);
  }
  const rows = [...familyNames].map((family) => {
    const per = pages.map((page) => {
      const f = page.sheets.find((s) => s.name.endsWith("/main.css"))?.families;
      return { used: f?.used.get(family) || 0, unused: f?.unused.get(family) || 0 };
    });
    return { family, total: per[0] ? per[0].used + per[0].unused : 0, per };
  });
  rows.sort((a, b) => b.total - a.total);

  fs.mkdirSync(outDir, { recursive: true });
  const csv = ["family,total_bytes," + pages.map((p) => `${p.id}_used_bytes`).join(",")];
  for (const row of rows) csv.push([JSON.stringify(row.family), row.total, ...row.per.map((p) => p.used)].join(","));
  fs.writeFileSync(path.join(outDir, "families.csv"), csv.join("\n") + "\n");

  const md = [];
  md.push(`# Stylesheet use by kind of page`, "");
  md.push(
    `Source: ${opt.base ? base : `the built folder \`${opt.dir || "_site"}\`, served locally`}. States per page: ${STATES.map((s) => s.id).join(", ")}; scrolled to the end.`,
    ""
  );
  md.push(`| Page | main.css used | main.css unused | All sheets used | All sheets sent (gzip) |`, `| --- | --- | --- | --- | --- |`);
  for (const page of pages) {
    const main = page.sheets.find((s) => s.name.endsWith("/main.css"));
    const all = page.sheets.reduce((a, s) => ({ total: a.total + s.total, used: a.used + s.used, encoded: a.encoded + (s.encoded || 0) }), {
      total: 0,
      used: 0,
      encoded: 0,
    });
    md.push(
      `| ${page.label} | ${main ? `${kb(main.used)} KB (${pct(main.used, main.total)})` : "n/a"} | ${main ? `${kb(main.total - main.used)} KB` : "n/a"} | ` +
        `${kb(all.used)} of ${kb(all.total)} KB (${pct(all.used, all.total)}) | ${kb(all.encoded)} KB in ${page.sheets.length} files |`
    );
  }
  md.push("", `## The largest families in main.css, and how much of each a page uses`, "");
  md.push(`| Family | In main.css | ${pages.map((p) => p.label).join(" | ")} |`, `| --- | --- | ${pages.map(() => "---").join(" | ")} |`);
  for (const row of rows.slice(0, top))
    md.push(`| \`${row.family}\` | ${kb(row.total)} KB | ${row.per.map((p) => pct(p.used, row.total)).join(" | ")} |`);
  const shown = rows.slice(0, top).reduce((sum, r) => sum + r.total, 0);
  const mainTotal = rows.reduce((sum, r) => sum + r.total, 0);
  md.push(
    "",
    `These ${Math.min(top, rows.length)} families are ${pct(shown, mainTotal)} of main.css (${kb(shown)} of ${kb(mainTotal)} KB); ${rows.length} families in all (families.csv).`,
    ""
  );
  md.push(`## Every stylesheet, per page`, "");
  for (const page of pages) {
    md.push(`### ${page.label} (\`${page.path}\`)`, "", `| Sheet | Size | Used | Sent | Blocks first paint |`, `| --- | --- | --- | --- | --- |`);
    for (const s of page.sheets)
      md.push(
        `| \`${s.name}\` | ${kb(s.total)} KB | ${kb(s.used)} KB (${pct(s.used, s.total)}) | ${s.encoded ? `${kb(s.encoded)} KB` : "n/a"} | ${s.blocking || "n/a"} |`
      );
    md.push("");
  }
  fs.writeFileSync(path.join(outDir, "coverage.md"), md.join("\n"));
  fs.writeFileSync(
    path.join(outDir, "coverage.json"),
    JSON.stringify(
      {
        base: opt.base ? base : `served from ${opt.dir || "_site"}`,
        states: STATES,
        pages: pages.map((p) => ({
          ...p,
          sheets: p.sheets.map((s) => ({
            ...s,
            families: s.families ? { used: Object.fromEntries(s.families.used), unused: Object.fromEntries(s.families.unused) } : null,
          })),
        })),
      },
      null,
      1
    )
  );
  console.log(`\nWrote ${path.relative(process.cwd(), outDir)}/coverage.md, coverage.json and families.csv`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
