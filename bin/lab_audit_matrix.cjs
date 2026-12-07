// node bin/lab_audit_matrix.cjs <outDir> [--routes=home,publications,...] [--modes=noon,evening] [--looks=realistic,pencil]
//   [--widths=1440,390] [--h=1000] [--heights=1000,1080] [--touch=auto|on|off] [--base=...] [--no-shots] [--resume]
//   [--summary-only] [--crops=40]
//
// Runs bin/lab_audit.cjs over a list of page states in one browser and writes one combined summary.md:
// a row per state (failures per check) and the worst contrast rows across all states, each with a crop
// of the ordinary screenshot (outlined in red) under <outDir>/crops/. Like the single-page tool, it
// measures pages against the checkable rules recorded in WEBSITE_DESIGN_HEURISTICS.md; its numbers are
// prompts for a person to look, not a pass mark. The summary is rebuilt from every <state>.json in
// <outDir>, so several runs into the same folder combine.
//
// Width and height pair up by position when --heights is given (for example --widths=1920,2560
// --heights=1080,1440). --touch=auto (default) turns touch on for widths under 768.
const fs = require("fs");
const path = require("path");
const { PNG } = require("pngjs");
const A = require("./lab_audit.cjs");

function parseArgs(argv) {
  const pos = [],
    opt = {};
  for (const a of argv) {
    const m = a.match(/^--([^=]+)(?:=([\s\S]*))?$/);
    if (m) opt[m[1]] = m[2] ?? true;
    else pos.push(a);
  }
  return { pos, opt };
}
const list = (v, d) => (v === undefined || v === true ? d : String(v).split(",").filter(Boolean));
const stateName = (route, w, h, mode, look, touch) =>
  [route, w + "x" + h, mode || "auto", look || "default", touch ? "touch" : ""].filter(Boolean).join("-");

const SUMMARY_COLS = [
  ["contrast fail", (c) => c.contrastFail],
  ["busy", (c) => c.contrastBusy],
  ["reading<7", (c) => c.reading7],
  ["<12px", (c) => c.smallText],
  ["tracked caps", (c) => c.tracked],
  ["sizes", (c) => c.sizes],
  ["size/wt", (c) => c.pairs],
  ["<24 targets", (c) => c.targets24],
  ["<44 touch", (c) => c.touch44],
  ["close pairs", (c) => c.touchPairs],
  ["overflow", (c) => c.overflow],
  ["own scroll", (c) => c.ownScroll],
  ["cpl>80", (c) => c.measureLong],
  ["cpl<40", (c) => c.measureShort],
  ["trans:all", (c) => c.transitionAll],
  ["loops", (c) => c.loops],
  ["running 3s", (c) => c.running3s],
  ["orange max", (c) => (c.accentMax * 100).toFixed(1) + "%"],
  ["img no alt", (c) => c.imgNoAlt],
  ["img big", (c) => c.imgOversized],
  ["img no dims", (c) => c.imgNoDims],
  ["focus none", (c) => c.focusNone],
  ["focus hidden", (c) => c.focusHidden],
  ["h1", (c) => c.h1],
  ["h skips", (c) => c.headingSkips],
  ["dup ids", (c) => c.dupIds],
];

function crop(pngFile, box, outFile, pad = 60) {
  const src = PNG.sync.read(fs.readFileSync(pngFile));
  const x0 = Math.max(0, box.x - pad),
    y0 = Math.max(0, box.y - pad);
  const x1 = Math.min(src.width, box.x + box.w + pad),
    y1 = Math.min(src.height, Math.min(box.y + box.h, box.y + 400) + pad);
  const w = x1 - x0,
    h = y1 - y0;
  if (w < 2 || h < 2) return false;
  const out = new PNG({ width: w, height: h });
  PNG.bitblt(src, out, x0, y0, w, h, 0, 0);
  // red outline around the measured text box, 2px outside it
  const bx0 = box.x - x0 - 2,
    by0 = box.y - y0 - 2,
    bx1 = box.x + box.w - x0 + 1,
    by1 = Math.min(box.y + box.h, box.y + 400) - y0 + 1;
  const put = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const i = (y * w + x) * 4;
    out.data[i] = 255;
    out.data[i + 1] = 0;
    out.data[i + 2] = 0;
    out.data[i + 3] = 255;
  };
  for (let x = bx0; x <= bx1; x++) {
    put(x, by0);
    put(x, by1);
  }
  for (let y = by0; y <= by1; y++) {
    put(bx0, y);
    put(bx1, y);
  }
  fs.writeFileSync(outFile, PNG.sync.write(out));
  return true;
}

function buildSummary(outDir, nCrops) {
  const files = fs
    .readdirSync(outDir)
    .filter((f) => f.endsWith(".json"))
    .sort();
  const results = [];
  for (const f of files) {
    try {
      const r = JSON.parse(fs.readFileSync(path.join(outDir, f), "utf8"));
      if (r && r.counts) results.push({ name: f.replace(/\.json$/, ""), r });
    } catch (e) {
      // not an audit file
    }
  }
  const out = [];
  out.push("# Page audit matrix", "");
  out.push(
    `${results.length} states. Numbers are prompts to look, not a pass mark. Each state has <name>.md and <name>.json beside this file; crops of the worst contrast rows are in crops/.`,
    ""
  );
  const bad = results.filter((x) => !x.r.observed.modeOk || !x.r.observed.lookOk);
  if (bad.length) out.push("States whose mode or look did not take: " + bad.map((x) => x.name).join(", "), "");
  out.push(
    A.mdTable(results, [
      ["state", (x) => x.name],
      ["mode seen", (x) => x.r.observed.themeMode],
      ...SUMMARY_COLS.map(([k, fn]) => [k, (x) => fn(x.r.counts)]),
    ])
  );
  // worst contrast rows across states (failures and busy backgrounds)
  const rows = [];
  for (const { name, r } of results)
    for (const row of r.contrast.rows) if (row.kind !== "reading<7") rows.push({ state: name, ...row, score: row.ratio / row.need });
  rows.sort((a, b) => a.score - b.score);
  const worst = rows.slice(0, nCrops);
  const cropDir = path.join(outDir, "crops");
  fs.mkdirSync(cropDir, { recursive: true });
  worst.forEach((row, i) => {
    const png = path.join(outDir, row.state + ".png");
    row.crop = "";
    if (fs.existsSync(png) && row.box) {
      const file = path.join(cropDir, String(i + 1).padStart(2, "0") + "-" + row.state + ".png");
      if (crop(png, row.box, file)) row.crop = "crops/" + path.basename(file);
    }
  });
  out.push("", `## The ${worst.length} worst contrast rows across all states`, "");
  out.push(
    A.mdTable(worst, [
      ["#", (x) => worst.indexOf(x) + 1],
      ["state", (x) => x.state],
      ["kind", (x) => x.kind],
      ["ratio", (x) => x.ratio],
      ["worst decile", (x) => x.worstDecile],
      ["need", (x) => x.need],
      ["fg", (x) => x.fg + (x.alpha < 1 ? "@" + x.alpha : "")],
      ["bg", (x) => x.bg],
      ["px", (x) => x.size + "/" + x.weight],
      ["text", (x) => x.text],
      ["selector", (x) => x.sel],
      ["y", (x) => x.y],
      ["n", (x) => x.count],
      ["notes", (x) => [x.shadow && "text-shadow", x.blend && "blend", x.busy && "busy", x.dimmed && "opacity<1"].filter(Boolean).join(" ")],
      ["crop", (x) => x.crop],
    ])
  );
  // the same failing selector across states, so a reader sees which problems repeat
  const bySel = new Map();
  for (const row of rows) {
    if (row.kind !== "fail") continue;
    const cur = bySel.get(row.sel) || { sel: row.sel, states: new Set(), worst: row.ratio, text: row.text, fg: row.fg, bg: row.bg };
    cur.states.add(row.state);
    if (row.ratio < cur.worst) Object.assign(cur, { worst: row.ratio, text: row.text, fg: row.fg, bg: row.bg });
    bySel.set(row.sel, cur);
  }
  const repeat = Array.from(bySel.values()).sort((a, b) => b.states.size - a.states.size || a.worst - b.worst);
  out.push("", "## Failing selectors by how many states they fail in", "");
  out.push(
    A.mdTable(repeat.slice(0, 50), [
      ["states", (x) => x.states.size],
      ["worst ratio", (x) => x.worst],
      ["fg/bg at worst", (x) => x.fg + " on " + x.bg],
      ["text", (x) => x.text],
      ["selector", (x) => x.sel],
    ])
  );
  fs.writeFileSync(path.join(outDir, "summary.md"), out.join("\n") + "\n");
  return { states: results.length, worst: worst.length };
}

module.exports = { buildSummary, crop };

if (require.main === module) {
  (async () => {
    const { pos, opt } = parseArgs(process.argv.slice(2));
    const outDir = pos[0];
    if (!outDir) {
      console.error(
        "usage: node bin/lab_audit_matrix.cjs <outDir> [--routes=home,post] [--modes=noon,evening] [--looks=realistic] [--widths=1440,390]"
      );
      process.exit(2);
    }
    fs.mkdirSync(outDir, { recursive: true });
    const nCrops = Number(opt.crops || 40);
    if (!opt["summary-only"]) {
      const routes = list(opt.routes, Object.keys(A.ROUTES));
      const modes = list(opt.modes, ["noon", "evening"]);
      const looks = list(opt.looks, ["realistic"]);
      const widths = list(opt.widths, ["1440", "390"]).map(Number);
      const heights = list(opt.heights, null);
      const touchMode = opt.touch === undefined || opt.touch === true ? (opt.touch === true ? "on" : "auto") : opt.touch;
      const base = opt.base || "http://127.0.0.1:4101/al-folio/";
      const browser = await A.launch();
      let done = 0;
      const total = routes.length * modes.length * looks.length * widths.length;
      try {
        for (let wi = 0; wi < widths.length; wi++) {
          const w = widths[wi];
          const h = heights ? Number(heights[wi] || heights[heights.length - 1]) : Number(opt.h || 1000);
          const touch = touchMode === "on" || (touchMode === "auto" && w < 768);
          for (const mode of modes) {
            // one context per viewport and mode; pages inside it share nothing that changes the state
            const ctx = await A.makeContext(browser, { w, h, mode, touch, css: opt.css, live: Boolean(opt.live), robot: Boolean(opt.robot) });
            for (const routeName of routes)
              for (const look of looks) {
                done++;
                const name = stateName(routeName, w, h, mode, look, touch);
                const outPrefix = path.join(outDir, name);
                if (opt.resume && fs.existsSync(outPrefix + ".json")) {
                  console.log(`[${done}/${total}] ${name} exists, skipped`);
                  continue;
                }
                try {
                  const r = await A.auditPage(ctx, { route: A.resolveRoute(routeName), look, mode, touch, base, outPrefix, shots: !opt["no-shots"] });
                  const c = r.counts;
                  console.log(
                    `[${done}/${total}] ${name}: mode=${r.observed.themeMode} contrast ${c.contrastFail} fail/${c.contrastBusy} busy, <12px ${c.smallText}, caps ${c.tracked}, targets ${c.targets24}, overflow ${c.overflow}, focus ${c.focusNone}, ${Math.round(r.page.ms / 1000)}s`
                  );
                } catch (e) {
                  console.log(`[${done}/${total}] ${name} FAILED: ${String(e.message).split("\n")[0].slice(0, 200)}`);
                }
              }
            await ctx.close();
          }
        }
      } finally {
        await browser.close();
      }
    }
    const s = buildSummary(outDir, nCrops);
    console.log(`summary: ${s.states} states, ${s.worst} worst rows -> ${path.join(outDir, "summary.md")}`);
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
