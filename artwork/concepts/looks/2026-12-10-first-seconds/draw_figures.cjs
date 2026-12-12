// node artwork/concepts/looks/2026-12-10-first-seconds/draw_figures.cjs [collect]
//
// Kept for the record (the design journal's keep-rule). It drew this entry's three plots from the CSV files
// beside it and cut the Publications pair from two of the tool's sheets. With `collect` it first gathers those
// CSV files from the measuring tools' working folders and copies the overview sheet:
//   first-seconds.csv       every load of bin/measure_first_seconds.cjs, from .jekyll-cache/first-seconds/dec10/
//                           (the first six columns say which build and under which conditions)
//   opening-3d.csv          the same tool's --open3d loads
//   main-css-families.csv   bin/measure_css_coverage.cjs, from .jekyll-cache/css-coverage/
//   main-css-pages.csv      the same run's totals for each page
//   one-off-values.csv      bin/count_one_off_values.cjs, from .jekyll-cache/one-off-values/
// The plots are drawn as HTML, photographed by Playwright's Chromium and saved as WebP, 1600 px wide.
// Colours: one blue ramp from the chart palette, checked with its validator as an ordered ramp.
const fs = require("node:fs");
const path = require("node:path");

const HERE = __dirname;
const REPO = path.resolve(HERE, "..", "..", "..", "..");
const { chromium } = require(path.join(REPO, "node_modules", "playwright"));

const PAGES = [
  ["home", "Home"],
  ["post", "Blog post"],
  ["blog", "Blog index"],
  ["publications", "Publications"],
  ["cv", "CV"],
  ["project", "Project page"],
];
// tag of a measuring pass -> what it stands for
// Builds: "before" is the site at 4b6a83218. "three-fixes" adds the blog picture, the Publications switcher
// and the top padding. "whole-font-preload" is three-fixes with a preload of the whole upright Inter (a trial,
// not kept). "small-font-first-cut" is three-fixes with Inter cut in two by the first cut, whose small files
// had no glyph names and shaded some letters differently at one device pixel a pixel. "small-font" is the same
// with the names kept (December 11): the state this entry ends on. "small-font-preload" adds a preload of the
// first cut's small upright file (a trial, not kept).
const PASSES = {
  "before-asis": { build: "before", processor: 1, drawing: "gpu" },
  "after-asis": { build: "three-fixes", processor: 1, drawing: "gpu" },
  "preload-asis": { build: "whole-font-preload", processor: 1, drawing: "gpu" },
  "latin-asis": { build: "small-font-first-cut", processor: 1, drawing: "gpu" },
  "final-asis": { build: "small-font", processor: 1, drawing: "gpu" },
  "latinpreload-asis": { build: "small-font-preload", processor: 1, drawing: "gpu" },
  "before-cpu6": { build: "before", processor: 6, drawing: "gpu" },
  "after-cpu6": { build: "three-fixes", processor: 6, drawing: "gpu" },
  "preload-cpu6": { build: "whole-font-preload", processor: 6, drawing: "gpu" },
  "latin-cpu6": { build: "small-font-first-cut", processor: 6, drawing: "gpu" },
  "final-cpu6": { build: "small-font", processor: 6, drawing: "gpu" },
  "latinpreload-cpu6": { build: "small-font-preload", processor: 6, drawing: "gpu" },
  // The first cut with and without its preload on a faster connection: 50 Mbit/s down, 20 up, 20 ms a request.
  "latin-fast-asis": { build: "small-font-first-cut", processor: 1, drawing: "gpu", down: 50, latency: 20 },
  "latinpreload-fast-asis": { build: "small-font-preload", processor: 1, drawing: "gpu", down: 50, latency: 20 },
  "latin-fast-cpu6": { build: "small-font-first-cut", processor: 6, drawing: "gpu", down: 50, latency: 20 },
  "latinpreload-fast-cpu6": { build: "small-font-preload", processor: 6, drawing: "gpu", down: 50, latency: 20 },
  "before-cpu6-nogpu": { build: "before", processor: 6, drawing: "none" },
  "before-cpu6-software": { build: "before", processor: 6, drawing: "swiftshader" },
  // The tool's own pictures slow software drawing further, so this condition was also timed without them.
  "before-cpu6-software-nopictures": { build: "before", processor: 6, drawing: "swiftshader", pictures: "no" },
  // The rest of Y4 (December 11), the home page only: "y4-before" is the site at aadbdecc0 with the December 11
  // edits, timed before and after "y4-preconnect" (the same page with a preconnect to cdn.jsdelivr.net, a trial,
  // not kept); "y4-no-material-icons" drops the unused Material Icons stylesheet from every page (kept).
  "y4-base": { build: "y4-before", processor: 6, drawing: "gpu" },
  "y4-preconnect": { build: "y4-preconnect", processor: 6, drawing: "gpu" },
  "y4-base2": { build: "y4-before-again", processor: 6, drawing: "gpu" },
  "y4-no-material": { build: "y4-no-material-icons", processor: 6, drawing: "gpu" },
};
const OPENING_PASSES = { "open3d-asis": 1, "open3d-cpu6": 6 };
const LAST_BUILD = "small-font";
const CONDITIONS = [
  { processor: 1, drawing: "gpu", name: "This Mac as it is", color: "#84b9f3" },
  { processor: 6, drawing: "gpu", name: "Processor slowed 6 times", color: "#338ced" },
  { processor: 6, drawing: "none", name: "Slowed 6 times, no GPU: pages composited on the processor", color: "#1b64be" },
  { processor: 6, drawing: "swiftshader", name: "Slowed 6 times, all drawing through SwiftShader (the audit's busy laptop)", color: "#0e3d7e" },
];
const INK = { surface: "#ffffff", primary: "#191919", secondary: "#666666", grid: "#e7e7e7", axis: "#c2c2c2" };
const SEQUENTIAL = [
  "#cce3fd",
  "#b6d5f8",
  "#9dc8f7",
  "#84b9f3",
  "#6aabf1",
  "#519ced",
  "#338ced",
  "#257de0",
  "#2370cd",
  "#1b64be",
  "#1757ac",
  "#0f4a96",
  "#0e3d7e",
];

const readCsv = (file) => {
  const [head, ...lines] = fs.readFileSync(path.join(HERE, file), "utf8").trim().split("\n");
  const keys = head.split(",");
  return lines.map((line) => {
    const cells = line.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((c) => c.replace(/,$/, "").replace(/^"|"$/g, ""));
    return Object.fromEntries(keys.map((k, i) => [k, cells[i]]));
  });
};
const median = (values) => {
  const v = [...values].sort((a, b) => a - b);
  return v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2;
};

function collect() {
  const from = path.join(REPO, ".jekyll-cache");
  const rows = [];
  let head = null;
  for (const [tag, meaning] of Object.entries(PASSES)) {
    const file = path.join(from, "first-seconds", "dec10", tag, "summary.csv");
    if (!fs.existsSync(file)) {
      console.log(`not there yet: ${path.relative(REPO, file)}`);
      continue;
    }
    const [h, ...lines] = fs.readFileSync(file, "utf8").trim().split("\n");
    head = `build,processor_slowdown,drawing,pictures_recorded,down_mbit_s,latency_ms,${h}`;
    const about = [meaning.build, meaning.processor, meaning.drawing, meaning.pictures || "yes", meaning.down || 10, meaning.latency || 40];
    for (const line of lines) rows.push(`${about.join(",")},${line}`);
  }
  if (head) fs.writeFileSync(path.join(HERE, "first-seconds.csv"), [head, ...rows].join("\n") + "\n");
  const opening = [];
  for (const [tag, processor] of Object.entries(OPENING_PASSES)) {
    const file = path.join(from, "first-seconds", "dec10", tag, "summary.csv");
    if (!fs.existsSync(file)) continue;
    const [h, ...lines] = fs.readFileSync(file, "utf8").trim().split("\n");
    if (!opening.length) opening.push(`processor_slowdown,${h}`);
    for (const line of lines) opening.push(`${processor},${line}`);
  }
  if (opening.length) fs.writeFileSync(path.join(HERE, "opening-3d.csv"), opening.join("\n") + "\n");
  const overview = path.join(from, "first-seconds", "dec10", "before-cpu6", "overview.webp");
  if (fs.existsSync(overview)) fs.copyFileSync(overview, path.join(HERE, "first-three-seconds-before.webp"));
  const coverage = JSON.parse(fs.readFileSync(path.join(from, "css-coverage", "coverage.json"), "utf8"));
  fs.copyFileSync(path.join(from, "css-coverage", "families.csv"), path.join(HERE, "main-css-families.csv"));
  const pages = ["page,main_css_bytes,main_css_gzip_bytes,main_css_used_bytes,all_sheets_bytes,all_sheets_used_bytes,all_sheets_gzip_bytes,sheets"];
  for (const p of coverage.pages) {
    const main = p.sheets.find((s) => s.name.endsWith("/main.css"));
    const sum = (key) => p.sheets.reduce((a, s) => a + (s[key] || 0), 0);
    pages.push([p.id, main.total, main.encoded, main.used, sum("total"), sum("used"), sum("encoded"), p.sheets.length].join(","));
  }
  fs.writeFileSync(path.join(HERE, "main-css-pages.csv"), pages.join("\n") + "\n");
  fs.copyFileSync(path.join(from, "one-off-values", "files.csv"), path.join(HERE, "one-off-values.csv"));
  console.log(`collected ${rows.length} loads, ${coverage.pages.length} pages of stylesheet use, and the one-off counts`);
}

const STYLE = `
  body{margin:0;background:${INK.surface};color:${INK.primary};font:13px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;width:800px}
  .fig{padding:22px 26px 20px}
  h1{font-size:17px;font-weight:650;margin:0 0 3px} .sub{color:${INK.secondary};margin:0 0 14px;font-size:12px;max-width:740px}
  .note{color:${INK.secondary};font-size:11.5px;margin:12px 0 0;max-width:740px}
  .legend{display:grid;grid-template-columns:1fr;gap:3px;margin:0 0 12px;font-size:12px;color:${INK.secondary}}
  .legend span{display:flex;align-items:center;gap:7px} .legend i{width:12px;height:12px;border-radius:3px;flex:none}
  svg text{font:12px system-ui,-apple-system,"Segoe UI",sans-serif;fill:${INK.secondary}} svg .name{fill:${INK.primary};font-weight:600} svg .value{fill:${INK.primary};font-variant-numeric:tabular-nums}
  h2{font-size:13.5px;font-weight:650;margin:22px 0 8px}
`;

function firstPaintFigure() {
  const loads = readCsv("first-seconds.csv").filter((r) => r.build === "before" && r.down_mbit_s === "10");
  const groups = PAGES.map(([id, label]) => ({
    label,
    bars: CONDITIONS.map((c) => {
      const wanted = c.drawing === "swiftshader" ? "no" : "yes";
      const values = loads
        .filter((r) => r.page === id && Number(r.processor_slowdown) === c.processor && r.drawing === c.drawing && r.pictures_recorded === wanted)
        .map((r) => Number(r.fcp_ms) / 1000);
      return values.length ? { ...c, mid: median(values), low: Math.min(...values), high: Math.max(...values) } : null;
    }).filter(Boolean),
  }));
  const shown = CONDITIONS.filter((c) => groups.some((g) => g.bars.some((b) => b.name === c.name)));
  const left = 104;
  const plot = 580;
  const top = 8;
  const bar = 11;
  const gap = 2;
  const groupGap = 15;
  const max = Math.ceil(Math.max(...groups.flatMap((g) => g.bars.map((b) => b.high))) + 0.35);
  const x = (v) => left + (v / max) * plot;
  let y = top;
  const parts = [];
  for (let t = 0; t <= max; t++)
    parts.push(`<line x1="${x(t)}" x2="${x(t)}" y1="${top - 4}" y2="__BOTTOM__" stroke="${t === 0 ? INK.axis : INK.grid}" stroke-width="1"/>`);
  for (const g of groups) {
    const height = g.bars.length * (bar + gap) - gap;
    parts.push(`<text class="name" x="${left - 12}" y="${y + height / 2 + 4}" text-anchor="end">${g.label}</text>`);
    for (const b of g.bars) {
      const w = Math.max(2, x(b.mid) - left);
      // Square at the baseline, rounded at the data end.
      parts.push(`<path d="M${left},${y} h${w - 4} a4,4 0 0 1 4,4 v${bar - 8} a4,4 0 0 1 -4,4 h${-(w - 4)} z" fill="${b.color}"/>`);
      if (b.high - b.low > 0.03)
        parts.push(
          `<line x1="${x(b.low)}" x2="${x(b.high)}" y1="${y + bar / 2}" y2="${y + bar / 2}" stroke="${INK.primary}" stroke-width="1.5" stroke-linecap="round" opacity="0.55"/>`
        );
      parts.push(`<text class="value" x="${x(Math.max(b.mid, b.high)) + 7}" y="${y + bar - 1}">${b.mid.toFixed(2)} s</text>`);
      y += bar + gap;
    }
    y += groupGap - gap;
  }
  const bottom = y - groupGap + 6;
  for (let t = 0; t <= max; t++) parts.push(`<text x="${x(t)}" y="${bottom + 16}" text-anchor="middle">${t} s</text>`);
  const svg = `<svg width="748" height="${bottom + 24}" viewBox="0 0 748 ${bottom + 24}">${parts.join("").replaceAll("__BOTTOM__", String(bottom))}</svg>`;
  return `<!doctype html><meta charset="utf-8"><style>${STYLE}</style><div class="fig">
    <h1>Time to the first paint of six pages, by how the page is drawn</h1>
    <p class="sub">Seconds from the request to the first text or picture on screen. Median of three loads; the thin line is their range. Empty cache, 10 Mbit/s down, 40 ms a request, 1440 by 1000. Apple M6, Chrome for Testing 145, December 10, 2026, the site at 4b6a83218.</p>
    <div class="legend">${shown.map((c) => `<span><i style="background:${c.color}"></i>${c.name}</span>`).join("")}</div>
    ${svg}
    <p class="note">The slowed processor is this machine's speed divided by six, not a model of one laptop. SwiftShader is a software stand-in for the GPU: with it the page's own layers are drawn through an emulated GPU on the processor. That condition was timed without the tool's pictures, which slow it further.</p>
  </div>`;
}

// Before and after, as a dot for each state joined by a line: three measures, each on its own scale.
function beforeAfterFigure() {
  const loads = readCsv("first-seconds.csv").filter((r) => Number(r.processor_slowdown) === 6 && r.drawing === "gpu" && r.down_mbit_s === "10");
  const of = (build, id, key) => {
    const values = loads.filter((r) => r.build === build && r.page === id).map((r) => Number(r[key]));
    return values.length ? median(values) : null;
  };
  const BEFORE = "#84b9f3";
  const AFTER = "#0e3d7e";
  const left = 104;
  const plot = 500;
  const panel = (title, key, unit, digits, scale, step) => {
    const rows = PAGES.map(([id, label]) => ({ label, a: of("before", id, key), b: of(LAST_BUILD, id, key) })).filter(
      (r) => r.a !== null && r.b !== null
    );
    const max = Math.ceil(Math.max(...rows.flatMap((r) => [r.a, r.b])) / scale / step) * step;
    const x = (v) => left + (v / scale / max) * plot;
    const show = (v) => `${(v / scale).toFixed(digits)}${unit}`;
    const height = rows.length * 22 + 26;
    const parts = [];
    for (let t = 0; t <= max + 1e-9; t += step) {
      parts.push(
        `<line x1="${x(t * scale)}" x2="${x(t * scale)}" y1="2" y2="${height - 22}" stroke="${t === 0 ? INK.axis : INK.grid}" stroke-width="1"/>`
      );
      parts.push(`<text x="${x(t * scale)}" y="${height - 6}" text-anchor="middle">${Number(t.toFixed(3))}${unit}</text>`);
    }
    rows.forEach((r, i) => {
      const y = 14 + i * 22;
      const same = Math.abs(x(r.a) - x(r.b)) < 1.5;
      parts.push(`<text class="name" x="${left - 12}" y="${y + 4}" text-anchor="end">${r.label}</text>`);
      if (!same) parts.push(`<line x1="${x(r.b)}" x2="${x(r.a)}" y1="${y}" y2="${y}" stroke="${INK.axis}" stroke-width="2"/>`);
      if (!same) parts.push(`<circle cx="${x(r.a)}" cy="${y}" r="5" fill="${BEFORE}" stroke="${INK.surface}" stroke-width="2"/>`);
      parts.push(`<circle cx="${x(r.b)}" cy="${y}" r="5" fill="${AFTER}" stroke="${INK.surface}" stroke-width="2"/>`);
      const right = Math.max(x(r.a), x(r.b));
      parts.push(`<text class="value" x="${right + 11}" y="${y + 4}">${same ? `${show(r.b)}, no change` : `${show(r.a)} to ${show(r.b)}`}</text>`);
    });
    return `<h2>${title}</h2><svg width="748" height="${height}" viewBox="0 0 748 ${height}">${parts.join("")}</svg>`;
  };
  return `<!doctype html><meta charset="utf-8"><style>${STYLE}</style><div class="fig">
    <h1>Six pages before and after the day's four small changes</h1>
    <p class="sub">A first visit with an empty cache, processor slowed six times, 10 Mbit/s down, 40 ms a request, 1440 by 1000. Median of three loads. Apple M6, Chrome for Testing 145; before on December 10, after on December 11, 2026.</p>
    <div class="legend"><span><i style="background:${BEFORE};border-radius:50%"></i>Before: the site at 4b6a83218</span><span><i style="background:${AFTER};border-radius:50%"></i>After: a 40 KB copy of one blog picture, the Publications switcher's place kept, the top padding set to the bar's height, and Inter cut to the characters the pages use</span></div>
    ${panel("Fetched in the first 8 seconds", "kb_in_window", " KB", 0, 1, 500)}
    ${panel("Until the page stops changing", "settled_ms", " s", 1, 1000, 0.5)}
    ${panel("Layout shift (the share of the screen that jumped, weighted by how far)", "layout_shift", "", 3, 1, 0.05)}
    <p class="note">The page has stopped changing at the first tenth of a second from which no later picture differs from the last one in more than 2% of its area. The first paint did not move: it is in the entry's table.</p>
  </div>`;
}

// One page's first second and a half, before above after: the head and the first two rows of each sheet.
function sheetPairFigure() {
  const sheet = (tag) => {
    const file = path.join(REPO, ".jekyll-cache", "first-seconds", "dec10", tag, "publications.webp");
    return fs.existsSync(file) ? `data:image/webp;base64,${fs.readFileSync(file).toString("base64")}` : null;
  };
  const [before, after] = [sheet("before-cpu6"), sheet(`${LAST_BUILD === "small-font" ? "final" : "after"}-cpu6`)];
  if (!before || !after) return null;
  const part = (label, data) => `<h2>${label}</h2><div class="crop"><img src="${data}" width="1600" height="900"></div>`;
  return `<!doctype html><meta charset="utf-8"><style>
    body{margin:0;background:#fbfaf7;color:#1d1b18;font:15px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;width:1600px}
    h2{font-size:17px;font-weight:650;margin:0;padding:12px 20px 0} .crop{height:384px;overflow:hidden} img{display:block}
  </style>${part("Before: the site at 4b6a83218", before)}${part("After the day's four changes", after)}`;
}

function mainCssFigure() {
  const pages = readCsv("main-css-pages.csv");
  const families = readCsv("main-css-families.csv")
    .map((r) => ({
      name: r.family,
      total: Number(r.total_bytes),
      used: Object.fromEntries(PAGES.map(([id]) => [id, Number(r[`${id}_used_bytes`] || 0)])),
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 16);
  const kb = (bytes) => (bytes / 1024).toFixed(bytes < 102400 ? 1 : 0);
  // Part one: a meter for each page, each against the whole sheet.
  const left = 104;
  const track = 430;
  const rows = PAGES.map(([id, label], i) => {
    const p = pages.find((r) => r.page === id);
    const share = Number(p.main_css_used_bytes) / Number(p.main_css_bytes);
    const y = 6 + i * 26;
    return `<text class="name" x="${left - 12}" y="${y + 11}" text-anchor="end">${label}</text>
      <rect x="${left}" y="${y}" width="${track}" height="12" rx="6" fill="#cce3fd"/>
      <rect x="${left}" y="${y}" width="${Math.max(12, track * share)}" height="12" rx="6" fill="#257de0"/>
      <text class="value" x="${left + track + 12}" y="${y + 11}">${kb(Number(p.main_css_used_bytes))} KB used, ${Math.round(share * 100)}%</text>`;
  });
  const total = Number(pages[0].main_css_bytes);
  const sent = Number(pages[0].main_css_gzip_bytes);
  // Part two: a grid, one row for each family of rules and one column for each page.
  const cellW = 86;
  const cellH = 22;
  const gridLeft = 190;
  const head = PAGES.map(([, label], i) => `<text x="${gridLeft + i * cellW + cellW / 2}" y="12" text-anchor="middle">${label}</text>`).join("");
  const shade = (share) => (share < 0.005 ? "#f3f3f3" : SEQUENTIAL[Math.min(SEQUENTIAL.length - 1, Math.floor(share * SEQUENTIAL.length))]);
  const grid = families
    .map((f, r) => {
      const y = 20 + r * (cellH + 2);
      const cells = PAGES.map(([id], i) => {
        const share = f.total ? f.used[id] / f.total : 0;
        const dark = share >= 0.45;
        const label =
          share >= 0.05
            ? `<text x="${gridLeft + i * cellW + cellW / 2}" y="${y + 15}" text-anchor="middle" style="fill:${dark ? "#ffffff" : "#0b0b0b"};font-variant-numeric:tabular-nums">${Math.round(share * 100)}%</text>`
            : "";
        return `<rect x="${gridLeft + i * cellW + 1}" y="${y}" width="${cellW - 2}" height="${cellH}" rx="3" fill="${shade(share)}"/>${label}`;
      }).join("");
      return `<text class="name" x="${gridLeft - 62}" y="${y + 15}" text-anchor="end" style="font-weight:500">${f.name.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</text><text class="value" x="${gridLeft - 10}" y="${y + 15}" text-anchor="end">${kb(f.total)} KB</text>${cells}`;
    })
    .join("");
  const gridHeight = 20 + families.length * (cellH + 2) + 4;
  const scale = SEQUENTIAL.map((c, i) => `<rect x="${gridLeft + i * 22}" y="0" width="21" height="10" fill="${c}"/>`).join("");
  return `<!doctype html><meta charset="utf-8"><style>${STYLE}</style><div class="fig">
    <h1>How much of the one stylesheet each kind of page uses</h1>
    <p class="sub">main.css is ${kb(total)} KB (${kb(sent)} KB as sent, compressed) and every page loads all of it before its first paint. Rules a page applied while it loaded and was scrolled to its end, at 1440 and 390 px wide, by day and by night. Chromium's CSS coverage, December 10, 2026, the site at 4b6a83218.</p>
    <svg width="748" height="${PAGES.length * 26 + 4}" viewBox="0 0 748 ${PAGES.length * 26 + 4}">${rows.join("")}</svg>
    <h2>The sixteen largest families of rules, and the share of each that a page uses</h2>
    <svg width="748" height="${gridHeight}" viewBox="0 0 748 ${gridHeight}">${head}${grid}</svg>
    <svg width="748" height="30" viewBox="0 0 748 30"><text x="${gridLeft - 10}" y="9" text-anchor="end">share used</text>${scale}<text x="${gridLeft}" y="24">under 8%</text><text x="${gridLeft + SEQUENTIAL.length * 22}" y="24" text-anchor="end">over 92%</text><rect x="${gridLeft + SEQUENTIAL.length * 22 + 26}" y="0" width="21" height="10" fill="#f3f3f3"/><text x="${gridLeft + SEQUENTIAL.length * 22 + 54}" y="9">none</text></svg>
    <p class="note">A family is the first word of a rule's class name (.home-hero and .home-desk are both "home"). A rule that only applies on hover, on focus, in an opened panel or in another look reads as unused here, so "used" is a floor.</p>
  </div>`;
}

// The journal keeps pictures at most 1600 px on their long side; a tall figure is scaled down to that.
const LONG_SIDE = 1600;

async function draw(browser, html, file, { width = 800, scale = 2, quality = 0.82 } = {}) {
  if (!html) return console.log(`${file}: not drawn, its measurements are not there`);
  const page = await browser.newPage({ viewport: { width, height: 600 }, deviceScaleFactor: scale });
  await page.setContent(html, { waitUntil: "load" });
  const png = await page.screenshot({ fullPage: true, type: "png" });
  const webp = await page.evaluate(
    async ([encoded, quality, longSide]) => {
      const img = new Image();
      img.src = `data:image/png;base64,${encoded}`;
      await img.decode();
      const k = Math.min(1, longSide / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.naturalWidth * k);
      canvas.height = Math.round(img.naturalHeight * k);
      const context = canvas.getContext("2d");
      context.imageSmoothingQuality = "high";
      context.drawImage(img, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL("image/webp", quality).split(",")[1];
    },
    [png.toString("base64"), quality, LONG_SIDE]
  );
  fs.writeFileSync(path.join(HERE, file), Buffer.from(webp, "base64"));
  await page.close();
  console.log(`${file}: ${Math.round(Buffer.from(webp, "base64").length / 1024)} KB`);
}

(async () => {
  if (process.argv[2] === "collect") collect();
  const browser = await chromium.launch();
  try {
    await draw(browser, firstPaintFigure(), "first-paint-by-condition.webp");
    await draw(browser, mainCssFigure(), "main-css-use.webp");
    await draw(browser, beforeAfterFigure(), "before-and-after.webp");
    await draw(browser, sheetPairFigure(), "publications-before-and-after.webp", { width: 1600, scale: 1, quality: 0.72 });
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
