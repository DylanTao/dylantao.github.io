#!/usr/bin/env node
// Do two builds of the site look the same?
//
//   node bin/compare_site_builds.cjs --a=<built folder> --b=<built folder> [--routes=home,post,blog,publications,cv,project]
//     [--sizes=1440x1000,390x844] [--mode=noon] [--look=<id>] [--rest=2500] [--out=.jekyll-cache/site-builds]
//
// A route is one of the six names above or any page's path, such as /projects/light-paths/.
//
// For a change that must not move a pixel: a font file cut down, a stylesheet split, a script loaded another way.
// Each page is opened as a visitor in both builds with motion reduced, left to rest, and photographed whole.
// Build A is photographed twice: what differs between those two pictures moves by itself (the control), and only
// a difference beyond it belongs to the change. The font files each build fetched are listed beside the counts.
// Both builds are served by bin/pages_like_server.cjs and analytics hosts are blocked, so no visit leaves this
// machine. Writes report.md and report.json, and for a page that differs a picture with those pixels in red.
// Exits 1 when a page of build B differs from build A by more than the control does, or could not be photographed.
// Chromium cannot photograph a page much taller than 16,000 px in one picture, so a taller page is photographed
// down to that depth, and the report gives its whole height.
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const { PNG } = require("pngjs");
const { startServer } = require("./pages_like_server.cjs");
const lib = require("./site_probe_lib.cjs");

const opt = lib.parseArgs(process.argv.slice(2));
if (typeof opt.a !== "string" || typeof opt.b !== "string") {
  console.error("Give two built folders: --a=<folder> --b=<folder>");
  process.exit(2);
}
const routeIds = String(typeof opt.routes === "string" ? opt.routes : Object.keys(lib.ROUTES).join(","))
  .split(",")
  .filter(Boolean);
const sizes = String(typeof opt.sizes === "string" ? opt.sizes : "1440x1000")
  .split(",")
  .map((s) => s.split("x").map(Number));
const mode = typeof opt.mode === "string" ? opt.mode : "noon";
const look = typeof opt.look === "string" ? opt.look : "";
const rest = opt.rest === undefined || opt.rest === true ? 2500 : Number(opt.rest);
const outDir = path.resolve(typeof opt.out === "string" ? opt.out : path.join(".jekyll-cache", "site-builds"));
const MAX_HEIGHT = 16000;

function asVisitor(themeMode) {
  Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false });
  if (window.top !== window) return;
  try {
    sessionStorage.setItem("theme", themeMode);
    sessionStorage.setItem("theme-manual", "true");
  } catch {}
}

async function photograph(browser, origin, route, [width, height]) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
    ignoreHTTPSErrors: true,
    locale: "en-US",
    timezoneId: "America/Los_Angeles",
  });
  try {
    await context.addInitScript(asVisitor, mode);
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setBlockedURLs", { urls: lib.BLOCKED_URLS });
    await page.goto(origin + route.path + (look ? `?look=${look}` : ""), { waitUntil: "load", timeout: 120000 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(rest);
    await page.evaluate(() => document.fonts.ready);
    const fonts = await page.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .filter((entry) => /\.(woff2?|ttf|otf)(\?|$)/.test(entry.name))
        .map((entry) => ({ file: new URL(entry.name).pathname, kb: Number((entry.encodedBodySize / 1024).toFixed(1)) }))
        .sort((a, b) => a.file.localeCompare(b.file))
    );
    const whole = await page.evaluate(() => Math.ceil(document.documentElement.scrollHeight));
    const clip = whole > MAX_HEIGHT ? { x: 0, y: 0, width, height: MAX_HEIGHT } : undefined;
    const picture = await page.screenshot({ fullPage: true, clip, type: "png", animations: "disabled", caret: "hide" });
    return { picture: PNG.sync.read(picture), fonts, whole };
  } finally {
    await context.close();
  }
}

/** Pixels whose colour differs at all, and those that differ by more than a rounding step in any channel. */
function differing(a, b) {
  if (a.width !== b.width || a.height !== b.height) return null;
  let any = 0;
  let clear = 0;
  const marked = new PNG({ width: a.width, height: a.height });
  for (let i = 0; i < a.data.length; i += 4) {
    const gap = Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]), Math.abs(a.data[i + 2] - b.data[i + 2]));
    const grey = 255 - Math.round((255 - (a.data[i] * 0.3 + a.data[i + 1] * 0.59 + a.data[i + 2] * 0.11)) * 0.25);
    marked.data[i] = gap ? 214 : grey;
    marked.data[i + 1] = gap ? 40 : grey;
    marked.data[i + 2] = gap ? 40 : grey;
    marked.data[i + 3] = 255;
    if (gap) any += 1;
    if (gap > 8) clear += 1;
  }
  return { any, clear, marked };
}

const fontList = (fonts) => (fonts.length ? fonts.map((f) => `${path.basename(f.file)} ${f.kb} KB`).join(", ") : "none");

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  const [a, b] = await Promise.all([startServer({ dir: opt.a }), startServer({ dir: opt.b })]);
  const browser = await chromium.launch({ args: lib.launchArgs("hardware") });
  const rows = [];
  try {
    for (const size of sizes) {
      for (const id of routeIds) {
        const route = lib.ROUTES[id] || (id.startsWith("/") ? { path: id, label: id } : null);
        if (!route) throw new Error(`Unknown route ${id}. Known: ${Object.keys(lib.ROUTES).join(", ")}, or a path that starts with /`);
        let row;
        try {
          const first = await photograph(browser, a.origin, route, size);
          const again = await photograph(browser, a.origin, route, size);
          const other = await photograph(browser, b.origin, route, size);
          const control = differing(first.picture, again.picture);
          const change = differing(first.picture, other.picture);
          const name = `${id.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "home"}-${size.join("x")}${look ? `-${look}` : ""}`;
          if (change && change.any > 0) fs.writeFileSync(path.join(outDir, `${name}-differs.png`), PNG.sync.write(change.marked));
          row = {
            id,
            label: route.label,
            size: size.join("x"),
            pixels: first.picture.width * first.picture.height,
            heights: [first.picture.height, again.picture.height, other.picture.height],
            whole: first.whole,
            control: control ? { any: control.any, clear: control.clear } : null,
            change: change ? { any: change.any, clear: change.clear } : null,
            fontsA: first.fonts,
            fontsB: other.fonts,
          };
          console.log(
            `${route.label} ${row.size}: A again ${control ? control.any : "another height"}, B against A ${change ? change.any : `another height (${row.heights[0]} and ${row.heights[2]} px)`} of ${row.pixels.toLocaleString("en-US")} pixels${row.whole > MAX_HEIGHT ? ` (the top ${MAX_HEIGHT.toLocaleString("en-US")} px of ${row.whole.toLocaleString("en-US")})` : ""}`
          );
        } catch (error) {
          row = { id, label: route.label, size: size.join("x"), error: String(error.message || error).split("\n")[0] };
          console.log(`${route.label} ${row.size}: could not be photographed: ${row.error}`);
        }
        rows.push(row);
      }
    }
  } finally {
    await browser.close();
    await Promise.all([a.close(), b.close()]);
  }
  const count = (d) =>
    d
      ? `${d.any.toLocaleString("en-US")}${d.clear !== d.any ? ` (${d.clear.toLocaleString("en-US")} by more than a rounding step)` : ""}`
      : "another height";
  const kb = (fonts) => fonts.reduce((sum, f) => sum + f.kb, 0).toFixed(0);
  const md = [
    "# Two builds of the site, pixel by pixel",
    "",
    `A: \`${path.resolve(opt.a)}\`. B: \`${path.resolve(opt.b)}\`. Theme ${mode}${look ? `, look ${look}` : ""}, motion reduced, whole page, Chromium ${browser.version()}, ${rest} ms of rest after the load event.`,
    "",
    "| Page | Size | Pixels | A photographed again (control) | B against A | Fonts fetched, A | Fonts fetched, B |",
    "| --- | --- | --- | --- | --- | --- | --- |",
    ...rows.map((r) =>
      r.error
        ? `| ${r.label} | ${r.size} | could not be photographed: ${r.error.replace(/\|/g, "/")} | | | | |`
        : `| ${r.label} | ${r.size} | ${r.pixels.toLocaleString("en-US")}${r.whole > MAX_HEIGHT ? ` (the top ${MAX_HEIGHT.toLocaleString("en-US")} px of ${r.whole.toLocaleString("en-US")})` : ""} | ${count(r.control)} | ${count(r.change)} | ${kb(r.fontsA)} KB: ${fontList(r.fontsA)} | ${kb(r.fontsB)} KB: ${fontList(r.fontsB)} |`
    ),
    "",
  ];
  fs.writeFileSync(path.join(outDir, "report.md"), md.join("\n"));
  fs.writeFileSync(
    path.join(outDir, "report.json"),
    JSON.stringify({ a: path.resolve(opt.a), b: path.resolve(opt.b), mode, look, rest, rows }, null, 2)
  );
  console.log(`\nWrote ${path.relative(process.cwd(), outDir)}/report.md`);
  const worse = rows.filter((r) => r.error || !r.change || !r.control || r.change.any > r.control.any);
  if (worse.length) {
    console.error(
      `${worse.length} page(s) of build B differ from build A by more than the control, or could not be photographed: ${worse.map((r) => `${r.id} ${r.size}`).join(", ")}`
    );
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
