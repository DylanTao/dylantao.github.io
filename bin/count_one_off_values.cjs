// node bin/count_one_off_values.cjs [--dir=_sass] [--out=.jekyll-cache/one-off-values] [--top=12]
//
// Counts the values in the site's Sass that are written out by hand where the design has a named value
// (docs/todo.md, step Y7; the names are in docs/material-lite-revamp.md). It turns "consistent color, font
// design" into four numbers that can go down:
//   colours     a hex, rgb(), hsl() or white/black written straight into a property
//   type sizes  a font-size that is a number and not one of the --type-* sizes
//   corners     a border-radius that is a number and not one of the --md-lite-shape-* steps
//   timings     a transition or animation duration that is a number and not a --motion-* or --spring-* value
// It also lists how many different values each of those has, and the same for spacing, which has no scale.
//
// What it does not count: a value given to a custom property (that is a definition; it is listed apart as
// "named locally" unless the property is one of the shared families), a fallback inside var(), 0, 50%, 100%
// and inherit, a corner given as a percentage (a shape, not a step), a step of the scale inside calc(), the
// 0.001ms that switches motion off, and the vendored Font Awesome files. It reads declarations with a pattern, not a Sass parser:
// a declaration that contains #{...} is skipped. Treat a file's count as where to look, then read the file.
//
// Writes <out>/report.md and <out>/files.csv and prints the totals.
const fs = require("node:fs");
const path = require("node:path");

// Custom-property families that are the design's shared names. A raw value given to one of these is the name's own value.
const SHARED = /^--(global|md|type|motion|spring|font|look|graphite|silk|glass|surface|brand)-/;
const SHAPE_STEPS_PX = new Set([4, 8, 12, 16, 28, 999, 9999]);

function stripComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
}

/** Removes var(...) groups, nested ones included, so that a fallback is not read as a hand-written value. */
function stripVars(value) {
  let out = "";
  for (let i = 0; i < value.length; i++) {
    if (value.startsWith("var(", i)) {
      let depth = 0;
      for (; i < value.length; i++) {
        if (value[i] === "(") depth++;
        else if (value[i] === ")" && --depth === 0) break;
      }
      out += "VAR";
    } else out += value[i];
  }
  return out;
}

/** Every `property: value` in Sass text, comments removed. Declarations with interpolation are skipped. */
function declarations(source) {
  const out = [];
  const pattern = /(?:^|[;{}])\s*(--[A-Za-z0-9_-]+|[a-z][a-z-]*)\s*:\s*([^;{}]+?)\s*(?=[;}])/g;
  const text = stripComments(source);
  for (let m = pattern.exec(text); m; m = pattern.exec(text)) {
    if (m[2].includes("#{") || m[2].endsWith("#")) continue;
    out.push({ property: m[1], value: m[2].replace(/\s+/g, " ") });
    pattern.lastIndex -= 1; // the closing ";" or "}" also opens the next declaration
  }
  return out;
}

function rawColours(value) {
  const v = stripVars(value).replace(/url\([^)]*\)/g, "URL");
  const found = [];
  for (const m of v.matchAll(/#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/g)) found.push(m[0].toLowerCase());
  for (const m of v.matchAll(/\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb)\(\s*[\d.+-][^)]*\)/g)) found.push(m[0].replace(/\s+/g, ""));
  for (const m of v.matchAll(/(?<![\w-])(?:white|black)(?![\w-])/g)) found.push(m[0]);
  return found;
}

function toPx(literal) {
  const m = literal.match(/^(-?\d*\.?\d+)(px|rem|em)?$/);
  if (!m) return null;
  return m[2] === "rem" || m[2] === "em" ? Number(m[1]) * 16 : Number(m[1]);
}

const lengths = (value) => [...stripVars(value).matchAll(/(?<![\w.#-])-?\d*\.?\d+(?:px|rem|em|%|vw|vh|ch)?(?![\w.%-])/g)].map((m) => m[0]);
const NEUTRAL = new Set(["0", "0px", "50%", "100%", "0%", "1", "0rem", "0em"]);

/** Classifies one declaration. Returns a list of findings: { kind, value, onScale? }. */
function classify({ property, value }) {
  const findings = [];
  const isDefinition = property.startsWith("--");
  const colours = rawColours(value);
  if (colours.length) {
    const kind = !isDefinition ? "colour" : SHARED.test(property) ? "colourShared" : "colourLocal";
    for (const c of colours) findings.push({ kind, value: c });
  }
  if (isDefinition) return findings;
  if (/^border(-[a-z]+){0,2}-radius$/.test(property)) {
    // A percentage draws a shape (a circle, an ellipse), not a step of the scale, so it is not counted.
    const raw = lengths(value).filter((l) => !NEUTRAL.has(l) && !l.endsWith("%"));
    // A step of the scale with something taken off it, calc(var(--md-lite-shape-lg) - 0.5rem), still follows the scale.
    if (/var\(--md-lite-(shape|radius)/.test(value)) findings.push({ kind: "cornerNamed", value });
    else if (raw.length) for (const l of raw) findings.push({ kind: "corner", value: l, onScale: SHAPE_STEPS_PX.has(toPx(l)) });
    else if (value.includes("var(") || value.includes("$")) findings.push({ kind: "cornerOtherName", value });
  } else if (property === "font-size") {
    const raw = lengths(value).filter((l) => !NEUTRAL.has(l) && l !== "1em");
    if (/var\(--type-/.test(value)) findings.push({ kind: "typeNamed", value });
    else if (raw.length) findings.push({ kind: "type", value });
    else if (value.includes("var(") || value.includes("$")) findings.push({ kind: "typeOtherName", value });
  } else if (/^(transition|animation)(-duration|-delay)?$/.test(property)) {
    // Not counted: 0s, and the 0.001ms that switches motion off for visitors who ask for less of it.
    const raw = [...stripVars(value).matchAll(/(?<![\w.-])\d*\.?\d+m?s\b/g)]
      .map((m) => m[0])
      .filter((d) => (d.endsWith("ms") ? parseFloat(d) >= 1 : parseFloat(d) >= 0.001));
    if (raw.length) for (const d of raw) findings.push({ kind: "timing", value: d });
    else if (/var\(--(motion|spring)-/.test(value)) findings.push({ kind: "timingNamed", value });
  } else if (/^(margin|padding)(-[a-z-]+)?$|^(row-|column-)?gap$/.test(property)) {
    for (const l of lengths(value).filter((x) => !NEUTRAL.has(x))) findings.push({ kind: "space", value: l });
  }
  return findings;
}

function countFile(source) {
  const counts = {
    colour: 0,
    colourLocal: 0,
    colourShared: 0,
    corner: 0,
    cornerOnScale: 0,
    cornerNamed: 0,
    cornerOtherName: 0,
    type: 0,
    typeNamed: 0,
    typeOtherName: 0,
    timing: 0,
    timingNamed: 0,
    space: 0,
  };
  const values = { colour: new Map(), corner: new Map(), type: new Map(), timing: new Map(), space: new Map() };
  for (const declaration of declarations(source))
    for (const f of classify(declaration)) {
      counts[f.kind]++;
      if (f.kind === "corner" && f.onScale) counts.cornerOnScale++;
      if (values[f.kind]) values[f.kind].set(f.value, (values[f.kind].get(f.value) || 0) + 1);
    }
  return { counts, values };
}

module.exports = { stripComments, stripVars, declarations, rawColours, classify, countFile };

if (require.main === module) {
  const opt = Object.fromEntries(
    process.argv.slice(2).map((a) => {
      const m = a.match(/^--([^=]+)(?:=([\s\S]*))?$/);
      return m ? [m[1], m[2] ?? true] : [a, true];
    })
  );
  const dir = path.resolve(typeof opt.dir === "string" ? opt.dir : "_sass");
  const outDir = path.resolve(typeof opt.out === "string" ? opt.out : path.join(".jekyll-cache", "one-off-values"));
  const top = Number(opt.top || 12);
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".scss"))
    .sort();
  const rows = files.map((file) => ({
    file,
    bytes: fs.statSync(path.join(dir, file)).size,
    ...countFile(fs.readFileSync(path.join(dir, file), "utf8")),
  }));
  const total = {};
  const all = { colour: new Map(), corner: new Map(), type: new Map(), timing: new Map(), space: new Map() };
  for (const row of rows) {
    for (const [k, v] of Object.entries(row.counts)) total[k] = (total[k] || 0) + v;
    for (const [kind, map] of Object.entries(row.values)) for (const [value, n] of map) all[kind].set(value, (all[kind].get(value) || 0) + n);
  }
  const share = (part, whole) => (whole ? `${Math.round((100 * part) / whole)}%` : "n/a");
  const commonest = (map, n = 8) =>
    [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, n)
      .map(([value, count]) => `\`${value}\` ${count}`)
      .join(", ");
  const md = [
    `# Hand-written values in \`${path.relative(process.cwd(), dir)}\``,
    "",
    `${files.length} files, ${Math.round(rows.reduce((a, r) => a + r.bytes, 0) / 1024)} KB. Counted by \`bin/count_one_off_values.cjs\`.`,
    "",
  ];
  md.push(`| What | Written by hand | Through a shared name | Different hand-written values |`, `| --- | --- | --- | --- |`);
  md.push(
    `| Colours in a property | ${total.colour} | not counted (${total.colourShared} more are the shared names' own values, ${total.colourLocal} are given to a local name) | ${all.colour.size} |`
  );
  md.push(
    `| Type sizes (\`font-size\`) | ${total.type} | ${total.typeNamed} (${share(total.typeNamed, total.type + total.typeNamed + total.typeOtherName)} of all) | ${all.type.size} |`
  );
  md.push(
    `| Corners (\`border-radius\`) | ${total.corner}, of which ${total.cornerOnScale} equal a step of the scale | ${total.cornerNamed} (${share(total.cornerNamed, total.corner + total.cornerNamed + total.cornerOtherName)} of all) | ${all.corner.size} |`
  );
  md.push(`| Timings (transition, animation) | ${total.timing} | ${total.timingNamed} declarations | ${all.timing.size} |`);
  md.push(`| Spacing (margin, padding, gap), no scale exists | ${total.space} | n/a | ${all.space.size} |`, "");
  md.push(
    `Commonest hand-written values. Colours: ${commonest(all.colour)}. Type sizes: ${commonest(all.type)}. Corners: ${commonest(all.corner)}. Timings: ${commonest(all.timing)}.`,
    ""
  );
  const worst = (key, label) => {
    md.push(`## ${label}, worst files first`, "", `| File | Count | Share of all |`, `| --- | --- | --- |`);
    for (const row of [...rows].sort((a, b) => b.counts[key] - a.counts[key]).slice(0, top))
      if (row.counts[key]) md.push(`| \`${row.file}\` | ${row.counts[key]} | ${share(row.counts[key], total[key])} |`);
    md.push("");
  };
  worst("colour", "Colours written into a property");
  worst("type", "Type sizes written by hand");
  worst("corner", "Corners written by hand");
  worst("timing", "Timings written by hand");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "report.md"), md.join("\n"));
  const keys = Object.keys(rows[0].counts);
  fs.writeFileSync(
    path.join(outDir, "files.csv"),
    [["file", "bytes", ...keys].join(","), ...rows.map((r) => [r.file, r.bytes, ...keys.map((k) => r.counts[k])].join(","))].join("\n") + "\n"
  );
  console.log(md.slice(0, 11).join("\n"));
  console.log(`\nWrote ${path.relative(process.cwd(), outDir)}/report.md and files.csv`);
}
