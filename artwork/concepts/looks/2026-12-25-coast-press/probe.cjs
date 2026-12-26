const fs = require("node:fs"),
  path = require("node:path");
const { chromium } = require("playwright"),
  { PNG } = require("pngjs");
const [
  out = ".jekyll-cache/visual-qa/print-review",
  order = "realistic,cosmic,silkscreen,pencil",
  hours = "noon,evening",
  widths = "1440",
  route = "/",
  mode = "local",
  frames = "0",
] = process.argv.slice(2);
const report = [],
  errors = [];
fs.mkdirSync(out, { recursive: true });
const styles = order.split(",");
async function measure(browser, w) {
  const context = await browser.newContext({
    viewport: { width: w, height: w === 1280 ? 800 : w === 768 ? 1024 : 1000 },
    timezoneId: "America/Los_Angeles",
    reducedMotion: "reduce",
    locale: "en-US",
  });
  try {
    const page = await context.newPage(),
      downloads = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 640));
    });
    page.on("request", (req) => {
      if (req.url().includes("footer-coast/")) downloads.push(new URL(req.url()).pathname.split("/").pop());
    });
    await page.route("**/*livereload*", (r) => r.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
    if (mode !== "served")
      await page.route(/\/assets\/js\/footer-coast\/[^/?]+\.mjs(\?.*)?$/, async (r) => {
        const name = path.basename(new URL(r.request().url()).pathname),
          file = path.join("assets/js/footer-coast", name);
        if (!fs.existsSync(file)) return r.continue();
        await r.fulfill({ path: file, contentType: "text/javascript" });
      });
    await page.clock.setFixedTime(new Date("2026-12-08T12:00:00-08:00"));
    await page.goto((process.env.VISUAL_BASE_URL || "http://127.0.0.1:8080") + route, { waitUntil: "domcontentloaded" });
    await page.evaluate(() => document.fonts.ready);
    const hosts = [["footer", page.locator("[data-footer-coast]").last()]];
    if (route === "/" && !process.env.NO_MINI) hosts.unshift(["mini", page.locator("[data-miniature]").first()]);
    for (const [kind, h] of hosts) {
      if (!(await h.count())) throw new Error("Missing " + kind);
      await h.scrollIntoViewIfNeeded();
      await h.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await page.waitForFunction((el) => el.dataset.state === "ready", await h.elementHandle(), { timeout: 60000 });
      for (const time of hours.split(","))
        for (const style of styles) {
          await page.evaluate(
            ([style, time]) => {
              setThemeSetting(time);
              window.siteArt.set(style);
            },
            [style, time]
          );
          await page.waitForTimeout(360);
          if (style !== "realistic") {
            await page.waitForFunction(
              ({ el, style }) => el.getCoastEvidence().drawing?.look === style,
              { el: await h.elementHandle(), style },
              { timeout: 8000 }
            );
          }
          await h.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
          await page.waitForTimeout(280);
          const row = await h.evaluate((el, n) => {
            const a = el.getCoastEvidence();
            const root = document.documentElement;
            return {
              theme: a.theme,
              selected: root.dataset.artStyle,
              drawing: a.drawing,
              resources: a.resources,
              ms: n ? el.measureCoastDraw(n) : null,
            };
          }, +frames);
          if (row.selected !== style || row.theme !== time) throw Error(JSON.stringify(row));
          if (kind === "footer" && row.drawing && style !== "pencil")
            row.halo = await page.locator("footer.coastal-page-footer > .container").evaluate((e) => getComputedStyle(e).textShadow);
          const file = kind + "-" + w + "-" + time + "-" + style;
          await h.screenshot({ path: path.join(out, file + ".png"), timeout: 12000 });
          if (kind === "footer" && !process.env.NO_CREDIT) row.credit = await creditContrast(page);
          if (row.credit && (row.credit.samples < 100 || row.credit.min < 4.5))
            throw new Error("Credit failed: " + file + JSON.stringify(row.credit));
          if (!report.length && style === "realistic" && downloads.some((f) => /graphite|plates|press|drawings/.test(f)))
            throw Error("realistic fetched drawing");
          report.push({ file, ...row, modules: [...new Set(downloads)] });
          console.log(file, row.drawing?.look || "-", row.credit?.min?.toFixed(2) || "-", row.ms?.median.toFixed(2) || "-", errors.length);
          fs.writeFileSync(path.join(out, "check.json"), JSON.stringify({ report, errors }, null, 2));
          if (errors.length) throw Error(errors.join("\n"));
        }
    }
  } finally {
    await context.close();
  }
}
(async () => {
  const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
  try {
    for (const w of widths.split(",")) await measure(browser, +w);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.message, errors);
  process.exitCode = 1;
});
const channel = (v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
const luminance = (data, o) => 0.2126 * channel(data[o]) + 0.7152 * channel(data[o + 1]) + 0.0722 * channel(data[o + 2]);
async function creditContrast(page) {
  const credit = page.locator("footer.coastal-page-footer > .container");
  const { text, shadow } = await credit.evaluate((e) => ({ text: getComputedStyle(e).color, shadow: getComputedStyle(e).textShadow }));
  const clip = await credit.boundingBox();
  const paint = (fill, halo) =>
    credit.evaluate(
      (e, [fill, halo]) => {
        for (const node of [e, ...e.querySelectorAll("a, span")]) node.style.setProperty("color", fill, "important");
        e.style.textShadow = halo;
      },
      [fill, halo]
    );
  await paint("#000", "none");
  const inverse = PNG.sync.read(await page.screenshot({ clip }));
  await paint("#fff", "none");
  const mask = PNG.sync.read(await page.screenshot({ clip }));
  await paint("transparent", shadow);
  const back = PNG.sync.read(await page.screenshot({ clip }));
  await paint("", "");
  const glyph = (x, y) => {
    const o = (y * mask.width + x) * 4;
    return mask.data[o] - inverse.data[o] > 135;
  };
  const ring = [];
  for (let y = 2; y < mask.height - 2; y++)
    for (let x = 2; x < mask.width - 2; x++) {
      if (glyph(x, y)) continue;
      let near = false;
      for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2 && !near; dx++) near = glyph(x + dx, y + dy);
      if (near) ring.push(luminance(back.data, (y * back.width + x) * 4));
    }
  ring.sort((a, b) => a - b);
  const [r, g, b] = text.match(/\d+/g).map(Number);
  const ink = 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  const ratio = (l) => (Math.max(l, ink) + 0.05) / (Math.min(l, ink) + 0.05);
  // The worst case is the ring percentile closest to the ink: dark text over the darkest water.
  const pick = (q) => ring[Math.min(ring.length - 1, Math.floor(q * ring.length))];
  return { samples: ring.length, min: Math.min(...ring.map(ratio)), median: ratio(pick(0.5)), worst: ratio(ink < 0.2 ? pick(0.05) : pick(0.95)) };
}
