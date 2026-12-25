// Retained with the Dec 25 icon study. Compare a Docker preview with and without the local icon rules.
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { chromium, webkit } = require("playwright"),
  { PNG } = require("pngjs");
const { ROUTES, launchArgs } = require("../../../../bin/site_probe_lib.cjs");
const base = process.env.ICON_BASE || "http://127.0.0.1:8080";
const output = process.argv[2] || ".jekyll-cache/visual-qa/icon-fonts";
const folder = "assets/fonts/site-icons";
const files = JSON.parse(fs.readFileSync(folder + "/provenance.json", "utf8"));
const academic = fs.readFileSync("assets/css/academicons.min.css", "utf8");
const css = { base: fs.readFileSync(path.join(output, "base.css")), local: fs.readFileSync(path.join(output, "local.css")) };
const matrix = Object.entries(files).flatMap(([face, entry]) =>
  Object.keys(entry.icons).map((name) => (face === "academic" ? "ai ai-" + name : "fa-" + face + " fa-" + name))
);
const dynamic = ["fa-solid fa-frog", "fa-brands fa-linux", "ai ai-orcid", "fa-regular fa-star"];
const large = /\/(fa-(solid-900|brands-400)\.woff2|academicons\.ttf)$/;
const relevant = (name) => large.test(name) || name.includes("/site-icons/");
function changed(a, b) {
  const first = PNG.sync.read(a),
    last = PNG.sync.read(b);
  assert.deepEqual([first.width, first.height], [last.width, last.height]);
  let different = 0;
  for (let i = 0; i < first.data.length; i += 4) if (first.data.readUInt32LE(i) !== last.data.readUInt32LE(i)) different++;
  return different;
}
async function grid(page, classes, file) {
  const marks = await page.evaluate(async (names) => {
    const div = document.createElement("div");
    div.id = "icon-sample";
    div.setAttribute("aria-hidden", "true");
    div.style.cssText =
      "position:fixed;top:0;left:0;display:grid;grid-template-columns:repeat(8,44px);grid-auto-rows:44px;place-items:center;background:white;color:#17476d;z-index:2147483647;font-size:25px";
    document.documentElement.append(div);
    const icons = names.map((name) => {
      const mark = document.createElement("i");
      mark.className = name;
      div.append(mark);
      return mark;
    });
    const content = icons.map((icon) => getComputedStyle(icon, "::before").content);
    await document.fonts.ready;
    return content;
  }, classes);
  assert.ok(
    marks.every((m) => m && m !== "normal" && m !== "none"),
    "missing CSS icon in " + file
  );
  const target = page.locator("#icon-sample");
  const png = await target.screenshot({ path: path.join(output, file + ".png") });
  await target.evaluate((el) => el.remove());
  return png;
}
async function capture(browser, engine, width, id, mode) {
  const context = await browser.newContext({
    viewport: { width, height: 1000 },
    timezoneId: "America/Los_Angeles",
    locale: "en-US",
    reducedMotion: "reduce",
    serviceWorkers: "block",
  });
  const fonts = [],
    errors = [];
  try {
    const page = await context.newPage();
    const name = [engine, width, id, mode].join("-");
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("response", (res) => {
      const pathname = new URL(res.url()).pathname;
      if (res.request().resourceType() === "font" && relevant(pathname)) fonts.push(res.body().then((bytes) => [pathname, bytes.length]));
    });
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== base) return route.abort();
      const file = url.pathname;
      if (file.endsWith("/livereload.js")) return route.fulfill({ body: "", contentType: "text/javascript" });
      if (file.endsWith("/assets/css/site-icons.css")) {
        return route.fulfill({ contentType: "text/css", body: mode === "base" ? css.base : css.local });
      }
      if (file.endsWith("/assets/css/academicons.min.css"))
        return route.fulfill({ contentType: "text/css", body: mode === "base" ? academic.split("/* Portfolio subset.")[0] : academic });
      if (file.startsWith("/assets/fonts/site-icons/")) {
        if (mode === "blocked") return route.abort();
        return route.fulfill({ path: path.join(folder, path.basename(file)), contentType: "font/woff2" });
      }
      await route.continue();
    });
    await page.addInitScript(() => {
      if (!PerformanceObserver.supportedEntryTypes?.includes("largest-contentful-paint")) return;
      window.largestPaint = null;
      new PerformanceObserver((list) => {
        for (const p of list.getEntries()) window.largestPaint = { element: p.element?.localName, ms: Math.round(p.startTime), area: p.size };
      }).observe({ type: "largest-contentful-paint", buffered: true });
    });
    await page.clock.setFixedTime(new Date("2026-12-24T13:00:00-08:00"));
    const doc = await page.goto(base + (id === "projects" ? "/projects/" : ROUTES[id].path), { waitUntil: "load", timeout: 60000 });
    assert.ok(doc.ok(), name);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(400);
    const probe = await page.evaluate(() => ({
      largest: window.largestPaint || null,
      preview: document.elementFromPoint(165, 975)?.closest("img")?.currentSrc,
    }));
    const layout = await page.evaluate(() =>
      [...document.querySelectorAll(".fa-solid,.fa-brands,.ai")].map((item) => {
        const { width, height, x, y } = item.getBoundingClientRect();
        return [item.className, width, height, x, y];
      })
    );
    const pageShot = await page.screenshot({ path: path.join(output, name + ".png") });
    const downloads = Object.fromEntries(await Promise.all(fonts));
    const bytes = Object.values(downloads).reduce((a, b) => a + b, 0);
    const result = { engine, width, id, mode, bytes, downloads, layout, errors, probe };
    if (id === "publications") {
      result.known = await grid(page, matrix, name + "-common");
      result.other = await grid(page, dynamic, name + "-dynamic");
      result.afterDynamic = Object.fromEntries(await Promise.all(fonts));
      for (const file of Object.values(files)) assert.ok(result.afterDynamic["/" + file.source] > 0, "fallback was not requested: " + file.source);
    }
    const { known, other, ...details } = result;
    fs.writeFileSync(path.join(output, name + ".json"), JSON.stringify(details, null, 2));
    console.log(name, bytes, errors.length);
    return { ...result, pageShot };
  } finally {
    await context.close();
  }
}
async function run() {
  fs.mkdirSync(output, { recursive: true });
  const report = [];
  for (const engine of ["chromium", "webkit"]) {
    const browser = await (engine === "chromium" ? chromium : webkit).launch({ headless: true, args: engine === "chromium" ? launchArgs() : [] });
    try {
      for (const width of engine === "chromium" ? [1440, 390] : [390]) {
        const ids = width === 1440 ? ["publications", "project", "home", "projects", "post", "blog", "cv"] : ["publications", "project", "home"];
        for (const id of ids) {
          const baseline = await capture(browser, engine, width, id, "base");
          for (const mode of id === "publications" ? ["local", "blocked"] : ["local"]) {
            const local = await capture(browser, engine, width, id, mode);
            const result = {
              engine,
              width,
              id,
              mode,
              before: baseline.bytes,
              after: local.bytes,
              screen: changed(baseline.pageShot, local.pageShot),
              icons: local.known && changed(baseline.known, local.known),
              dynamic: local.other && changed(baseline.other, local.other),
              sameLayout: JSON.stringify(baseline.layout) === JSON.stringify(local.layout),
              errors: [...baseline.errors, ...local.errors],
            };
            if (mode === "local") for (const file of Object.keys(local.downloads)) assert.ok(file.includes("/site-icons/"), file);
            if (mode === "blocked") assert.equal(local.bytes, baseline.bytes);
            if (id === "publications") {
              assert.equal(result.icons, 0);
              assert.equal(result.dynamic, 0);
            }
            assert.deepEqual(result.errors, []);
            assert.ok(result.sameLayout);
            report.push(result);
            fs.writeFileSync(path.join(output, "report.json"), JSON.stringify(report, null, 2));
          }
        }
      }
    } finally {
      await browser.close();
    }
  }
  console.table(report);
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
