#!/usr/bin/env node
// Does a small copy of a font draw its characters exactly as the whole file does?
//
//   node bin/compare_font_drawing.cjs [--out=.jekyll-cache/font-drawing] [--also=<characters>]
//
// For each pair in assets/fonts/inter/provenance.json (`subsets.assets`: a small file and the whole file it
// was cut from, see bin/subset_inter.py) this draws the same sheet from each file, each in its own fresh
// Chromium with only that file loaded: every character of the small file, and lines of running text with the
// site's font features, at three weights and four sizes. It draws every sheet at one and at two device pixels
// a pixel, then counts the pixels that differ and the lines whose width differs. All must be 0. It writes the
// pictures and report.md, and exits 1 on any difference.
//
// Draw at one device pixel a pixel too: that is where hinting and anti-aliasing act, and on December 11, 2026
// it was the only density that showed a real difference. Small files cut without glyph names (the `post`
// table's format 3) drew some letters with other shading there, up to 108 of 255 levels on single pixels, while
// two device pixels a pixel showed none. bin/subset_inter.py keeps the names since.
// To check the check, add characters that only the whole file draws (--also=κΣ⌘): the run must then fail.
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const { PNG } = require("pngjs");
const { parseArgs } = require("./site_probe_lib.cjs");

const REPO = path.resolve(__dirname, "..");
const FONTS = path.join(REPO, "assets", "fonts", "inter");
const WEIGHTS = [400, 500, 600];
const SIZES = [13, 16, 20, 34];
const DENSITIES = [1, 2];
// Running text: letter pairs that kern, figures, punctuation, accents, and what the site's styles switch on.
const LINES = [
  "The quick brown fox jumps over the lazy dog. Pack my box with five dozen liquor jugs!",
  "AVATAR Tyranny Wave, To Yo Ty Va We r. f' P. L' “quoted” ‘single’ (parenthesis) [bracket] {brace}",
  "0123456789 1/2 3/4 10:45 am, $1,234.56 & 98.6% — 2019–2026 · 3 × 4 = 12 ≈ 11.9 ≤ 12 ≥ 11 ≠ 0",
  "Müller, Çelik, Łukasz, Dvořák, García-Peña, Ångström, Jørgensen, Sørensen, Þór, Zoë, naïve café",
  "→ ← ↑ ↓ ↗ ↘ ↩ ↪ … • ′ ″ † ‡ § ¶ © ® ™ € £ ¥ ° ± ÷ −5 fi fl ffi 1st 2nd H2O x² a/b 0O 1lI",
  "DesignWeaver: Dimensional Scaffolding for Text-to-Image Product Design (CHI ’25), pp. 1–26.",
];

const rangeList = (text) =>
  text.split(",").map((part) => {
    const [a, b] = part.trim().replace(/^U\+/i, "").split("-");
    return [parseInt(a, 16), parseInt(b ?? a, 16)];
  });

/** One sheet drawn from one file, loaded under the family "T" and nothing else. */
function sheet(pair, bytes, characters) {
  const style = pair.italic ? "italic" : "normal";
  const rows = [];
  for (let i = 0; i < characters.length; i += 48) rows.push(characters.slice(i, i + 48).join(" "));
  const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const blocks = [];
  for (const weight of WEIGHTS) {
    blocks.push(`<div class="all" style="font-weight:${weight}">${rows.map((row) => `<p>${escape(row)}</p>`).join("")}</div>`);
    for (const size of SIZES) {
      blocks.push(
        `<div class="text" style="font-weight:${weight};font-size:${size}px">${LINES.map((line) => `<p><span>${escape(line)}</span></p>`).join("")}</div>`
      );
    }
  }
  return `<!doctype html><meta charset="utf-8"><style>
    @font-face{font-family:"T";src:url(data:font/woff2;base64,${bytes.toString("base64")}) format("woff2");font-weight:400 600;font-style:${style}}
    html{background:#fff;color:#222} body{margin:16px;width:1500px;font-family:"T";font-style:${style};font-feature-settings:"cv02" 1,"cv03" 1,"cv04" 1;font-optical-sizing:auto}
    p{margin:0 0 6px;white-space:nowrap} .all{font-size:18px;margin:0 0 14px} .all p{white-space:pre-wrap;letter-spacing:0}
    .text{margin:0 0 12px} .text p:nth-child(3){font-variant-numeric:tabular-nums}
  </style><body>${blocks.join("")}</body>`;
}

/** Draw one sheet in a fresh browser, so no font, cache or glyph atlas is shared with the other file. */
async function draw(html, density) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1540, height: 1000 }, deviceScaleFactor: density });
    await page.setContent(html);
    await page.evaluate(async (weights) => {
      for (const weight of weights) await document.fonts.load(`${weight} 16px "T"`);
      await document.fonts.ready;
    }, WEIGHTS);
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const size = await page.evaluate(() => ({
      widths: [...document.querySelectorAll(".text span")].map((span) => span.getBoundingClientRect().width),
      height: document.body.getBoundingClientRect().height,
    }));
    const shot = await page.screenshot({ fullPage: true, type: "png" });
    return { shot, size, version: browser.version() };
  } finally {
    await browser.close();
  }
}

function differing(a, b) {
  const first = PNG.sync.read(a);
  const second = PNG.sync.read(b);
  if (first.width !== second.width || first.height !== second.height) return { pixels: first.width * first.height, differ: -1, inked: 0, most: 255 };
  let differ = 0;
  let inked = 0;
  let most = 0;
  for (let i = 0; i < first.data.length; i += 4) {
    const gap = Math.max(
      Math.abs(first.data[i] - second.data[i]),
      Math.abs(first.data[i + 1] - second.data[i + 1]),
      Math.abs(first.data[i + 2] - second.data[i + 2])
    );
    if (gap) differ += 1;
    most = Math.max(most, gap);
    if (first.data[i] < 250) inked += 1;
  }
  return { pixels: first.width * first.height, differ, inked, most };
}

async function compare(pair, out, also) {
  const whole = fs.readFileSync(path.join(FONTS, pair.from));
  const small = fs.readFileSync(path.join(FONTS, pair.file));
  const characters = [];
  for (const [first, last] of rangeList(pair.unicodeRange)) {
    for (let cp = first; cp <= last; cp += 1) {
      // No controls, spaces, formatting marks or combining accents on their own: they draw nothing by themselves.
      if (
        cp < 0x21 ||
        (cp >= 0x7f && cp <= 0xa0) ||
        (cp >= 0x300 && cp <= 0x36f) ||
        (cp >= 0x2000 && cp <= 0x200f) ||
        (cp >= 0x2028 && cp <= 0x202f) ||
        (cp >= 0x205f && cp <= 0x206f) ||
        cp === 0xfeff
      )
        continue;
      characters.push(String.fromCodePoint(cp));
    }
  }
  characters.push(...also);
  const results = [];
  for (const density of DENSITIES) {
    const a = await draw(sheet(pair, whole, characters), density);
    const b = await draw(sheet(pair, small, characters), density);
    const stem = `${pair.file.replace(".woff2", "")}-x${density}`;
    fs.writeFileSync(path.join(out, `${stem}-whole.png`), a.shot);
    fs.writeFileSync(path.join(out, `${stem}-small.png`), b.shot);
    const d = differing(a.shot, b.shot);
    results.push({
      pair: `${pair.file} against ${pair.from}`,
      density,
      characters: characters.length,
      lines: a.size.widths.length,
      ...d,
      widthsDiffer: a.size.widths.filter((width, i) => width !== b.size.widths[i]).length,
      sameHeight: a.size.height === b.size.height,
      bytes: [small.length, whole.length],
      version: a.version,
    });
  }
  return results;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const out = path.resolve(REPO, args.out || ".jekyll-cache/font-drawing");
  fs.mkdirSync(out, { recursive: true });
  const provenance = JSON.parse(fs.readFileSync(path.join(FONTS, "provenance.json"), "utf8"));
  const pairs = (provenance.subsets?.assets || []).map((asset) => ({ ...asset, italic: /Italic/.test(asset.file) }));
  if (!pairs.length) throw new Error("provenance.json lists no small files: run `python bin/subset_inter.py write` first.");
  const results = [];
  for (const pair of pairs) results.push(...(await compare(pair, out, typeof args.also === "string" ? [...args.also] : [])));
  const lines = [
    "# A small font file against the whole one",
    "",
    `Each sheet: every character of the small file and ${LINES.length} lines of running text, at weights ${WEIGHTS.join(", ")} and sizes ${SIZES.join(", ")} px, with the site's font features. Each file drawn alone in a fresh Chromium ${results[0]?.version || ""}, at ${DENSITIES.join(" and ")} device pixels a pixel.`,
    "",
    "| Pair | Device pixels a pixel | Small file | Whole file | Characters drawn | Pixels compared | Pixels with ink | Pixels that differ | Largest gap (of 255) | Lines whose width differs |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ...results.map(
      (r) =>
        `| ${r.pair} | ${r.density} | ${(r.bytes[0] / 1024).toFixed(1)} KB | ${(r.bytes[1] / 1024).toFixed(1)} KB | ${r.characters} | ${r.pixels.toLocaleString("en-US")} | ${r.inked.toLocaleString("en-US")} | ${r.differ.toLocaleString("en-US")} | ${r.most} | ${r.widthsDiffer} of ${r.lines} |`
    ),
    "",
  ];
  fs.writeFileSync(path.join(out, "report.md"), lines.join("\n"));
  console.log(lines.join("\n"));
  const failed = results.some((r) => r.differ !== 0 || r.widthsDiffer !== 0 || !r.sameHeight || r.inked === 0);
  if (failed) {
    console.error("The small file does not draw the same as the whole file.");
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
