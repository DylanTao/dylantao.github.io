#!/usr/bin/env node
// Share cards: the picture a link preview shows (Open Graph og:image), rendered from an HTML template
// with Playwright at 1200 x 630.
//
//   node bin/make_share_card.cjs --template=post --title="how to build your own portfolio website" \
//     --picture=assets/img/some-figure.png --out=assets/img/share/some-post-1200x630.jpg --check
//
// Templates live in bin/share-card/<name>.html (Jekyll does not build bin/). Each is a plain page that
// reads its words and pictures from window.CARD, so it can also be opened by hand. Every --<key>=<value>
// other than the options below becomes CARD[key]; --data='{"key": "value"}' sets several at once. A
// value ending in an image extension is a picture: a path on this machine (relative to the working
// directory), or several separated by "|". The site's own files, such as its Inter face, are served
// under /site/.
//
// Options: --out=<file.jpg|png> (required), --quality=<1-100> for JPEG (default 88), --check.
//
// --check measures the rendered card the way the platforms show it. Every text marked [data-text] needs
// a size of at least 32 px (the name, [data-text="name"], a cap height of at least 64 px), so it still
// reads when Slack shows the card 360 px wide, and a contrast of at least 4.5:1 with what is drawn
// behind it: the 1st percentile over the text's box, read from a second render with the text hidden.
// Everything marked [data-square] must sit inside the centre 630 x 630, which square previews crop to.
// The result is printed as JSON; the exit code is 1 when a check fails.
const path = require("node:path");
const fs = require("node:fs");

const repo = path.resolve(__dirname, "..");
const templates = path.join(__dirname, "share-card");
const IMAGE = /\.(png|jpe?g|webp|svg|gif|avif)$/i;
const TYPES = {
  html: "text/html; charset=utf-8",
  css: "text/css",
  js: "text/javascript",
  mjs: "text/javascript",
  json: "application/json",
  svg: "image/svg+xml",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  avif: "image/avif",
  woff2: "font/woff2",
};
const LIMITS = { nameCap: 64, text: 32, contrast: 4.5 };

function parseArgs(argv) {
  const opt = {};
  for (const a of argv) {
    const m = a.match(/^--([^=]+)(?:=([\s\S]*))?$/);
    if (m) opt[m[1]] = m[2] ?? true;
  }
  return opt;
}

// A picture value becomes a URL the card page can load: /file/<absolute path>.
function servedPath(value, cwd = process.cwd()) {
  if (typeof value !== "string" || !IMAGE.test(value) || /^(https?:|data:)/.test(value)) return value;
  if (value.includes("|"))
    return value
      .split("|")
      .map((part) => servedPath(part, cwd))
      .join("|");
  const absolute = path.isAbsolute(value) ? value : path.resolve(cwd, value);
  if (!fs.existsSync(absolute)) throw new Error(`picture not found: ${value}`);
  return "/file/" + encodeURIComponent(absolute);
}

// WCAG relative luminance of an sRGB colour [r, g, b] (0-255), and the contrast ratio of two luminances.
function luminance([r, g, b]) {
  const f = (v) => {
    v /= 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

// The square a square preview keeps: the middle height x height of the card.
const centreSquare = (width, height) => [(width - height) / 2, 0, (width + height) / 2, height];

// Judges what the page reported. items.texts: { kind, text, box: [x, y, w, h], fontSize, capHeight,
// color: "rgb(...)" }; items.square: { what, box: [left, top, right, bottom] }. readPixel(x, y) gives the
// [r, g, b] drawn behind the text at a card point.
function assess(items, readPixel, { width = 1200, height = 630, limits = LIMITS } = {}) {
  const texts = items.texts.map((t) => {
    const ink = luminance(
      t.color
        .match(/[\d.]+/g)
        .slice(0, 3)
        .map(Number)
    );
    const [x0, y0, w, h] = t.box;
    const ratios = [];
    for (let y = y0; y < y0 + h; y += 2) for (let x = x0; x < x0 + w; x += 2) ratios.push(contrast(ink, luminance(readPixel(x, y))));
    ratios.sort((a, b) => a - b);
    const worst = ratios.length ? ratios[Math.floor(ratios.length * 0.01)] : 0;
    const isName = t.kind === "name";
    const size = isName ? t.capHeight : t.fontSize;
    const sizeMin = isName ? limits.nameCap : limits.text;
    return { ...t, contrast: Math.round(worst * 100) / 100, sizeChecked: size, sizeMin, pass: worst >= limits.contrast && size >= sizeMin };
  });
  const [left, top, right, bottom] = centreSquare(width, height);
  const square = items.square.map((s) => ({
    ...s,
    inside: s.box[0] >= left - 0.5 && s.box[2] <= right + 0.5 && s.box[1] >= top - 0.5 && s.box[3] <= bottom + 0.5,
  }));
  return { ok: texts.every((t) => t.pass) && square.every((s) => s.inside), centreSquare: [left, top, right, bottom], texts, square };
}

async function measure(page, { width, height }) {
  const { PNG } = require("pngjs");
  const items = await page.evaluate(() => {
    // A text's own extent: the union of its line boxes, not the column it sits in.
    const tight = (e) => {
      const range = document.createRange();
      range.selectNodeContents(e);
      const r = range.getBoundingClientRect();
      return r.width && r.height ? r : e.getBoundingClientRect();
    };
    const read = (e) => {
      const r = tight(e);
      const cs = getComputedStyle(e);
      // The cap height of the face at this size, measured on a canvas.
      const g = document.createElement("canvas").getContext("2d");
      g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      return {
        kind: e.dataset.text || "text",
        text: e.textContent.trim().replace(/\s+/g, " ").slice(0, 60),
        box: [r.left, r.top, r.width, r.height].map((v) => Math.round(v * 10) / 10),
        fontSize: parseFloat(cs.fontSize),
        capHeight: Math.round(g.measureText("H").actualBoundingBoxAscent * 10) / 10,
        color: cs.color,
      };
    };
    return {
      texts: [...document.querySelectorAll("[data-text]")].map(read),
      square: [...document.querySelectorAll("[data-square]")].map((e) => {
        const r = e.hasAttribute("data-text") ? tight(e) : e.getBoundingClientRect();
        return { what: e.dataset.square || e.className, box: [r.left, r.top, r.right, r.bottom].map(Math.round) };
      }),
    };
  });
  // What is behind each text: the same card with every text made invisible.
  await page.addStyleTag({ content: "[data-text], [data-text] * { color: transparent !important; text-shadow: none !important; }" });
  await page.waitForTimeout(80);
  const png = PNG.sync.read(await page.screenshot({ type: "png" }));
  const scale = png.width / width;
  const readPixel = (x, y) => {
    const px = Math.min(png.width - 1, Math.max(0, Math.round(x * scale)));
    const py = Math.min(png.height - 1, Math.max(0, Math.round(y * scale)));
    const i = (py * png.width + px) * 4;
    return [png.data[i], png.data[i + 1], png.data[i + 2]];
  };
  return assess(items, readPixel, { width, height });
}

async function render({ template, data = {}, out, width = 1200, height = 630, check = false, quality = 88, cwd = process.cwd() }) {
  const { chromium } = require("playwright");
  const file = path.join(templates, `${template}.html`);
  if (!fs.existsSync(file)) throw new Error(`no template ${file}`);
  const card = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, servedPath(v, cwd)]));
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("requestfailed", (r) => errors.push("failed: " + r.url()));
    await page.route("http://card.test/**", (route) => {
      const rest = decodeURIComponent(new URL(route.request().url()).pathname);
      let target = null;
      if (rest === "/card.html") target = file;
      else if (rest.startsWith("/site/")) target = path.join(repo, rest.slice(6));
      else if (rest.startsWith("/file/")) target = rest.slice(6);
      else if (rest.startsWith("/templates/")) target = path.join(templates, rest.slice(11));
      if (!target || !fs.existsSync(target)) return route.fulfill({ status: 404, body: "missing" });
      return route.fulfill({ path: target, contentType: TYPES[path.extname(target).slice(1).toLowerCase()] || "application/octet-stream" });
    });
    await page.addInitScript((c) => (window.CARD = c), card);
    await page.goto("http://card.test/card.html", { waitUntil: "load" });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((i) => (i.complete ? null : i.decode().catch(() => null))));
      if (window.cardReady) await window.cardReady;
    });
    await page.waitForTimeout(150);
    const target = path.resolve(cwd, out);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const type = /\.jpe?g$/i.test(out) ? "jpeg" : "png";
    await page.screenshot({ path: target, type, ...(type === "jpeg" ? { quality: Number(quality) } : {}) });
    const report = check ? await measure(page, { width, height }) : null;
    if (errors.length) throw new Error("the card page reported: " + errors.slice(0, 5).join(" | "));
    return { out: target, report };
  } finally {
    await browser.close();
  }
}

module.exports = { LIMITS, parseArgs, servedPath, luminance, contrast, centreSquare, assess, render };

if (require.main === module) {
  const opt = parseArgs(process.argv.slice(2));
  if (!opt.template || !opt.out) {
    console.error(
      "usage: node bin/make_share_card.cjs --template=<name> --out=<file.jpg|png> [--title=... --picture=...] [--data=<json>] [--quality=88] [--check]"
    );
    process.exit(2);
  }
  const reserved = new Set(["template", "out", "data", "check", "quality"]);
  const data = { ...(opt.data ? JSON.parse(opt.data) : {}) };
  for (const [k, v] of Object.entries(opt)) if (!reserved.has(k)) data[k] = v;
  render({ template: opt.template, out: opt.out, data, check: Boolean(opt.check), quality: opt.quality || 88 })
    .then(({ out, report }) => {
      const bytes = fs.statSync(out).size;
      console.log(JSON.stringify({ out, kb: Math.round(bytes / 102.4) / 10, ...(report || {}) }, null, 2));
      if (report && !report.ok) process.exitCode = 1;
    })
    .catch((e) => {
      console.error(e.message || e);
      process.exitCode = 1;
    });
}
