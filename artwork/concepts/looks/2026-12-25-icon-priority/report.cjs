// Print paired differences in milliseconds. Optionally save the same FCP observations as an SVG.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { median } = require(path.resolve("bin/site_probe_lib.cjs"));

const [header, ...lines] = fs
  .readFileSync(process.argv[2] || path.join(__dirname, "visits.csv"), "utf8")
  .trim()
  .split(/\r?\n/);
const fields = header.split(",");
const rows = lines.map((line) => {
  const cells = line.split(",");
  assert.equal(cells.length, fields.length);
  return Object.fromEntries(fields.map((key, i) => [key, Number.isFinite(+cells[i]) ? +cells[i] : cells[i]]));
});
const routes = { projects: "Crafts", publications: "Publications", cv: "CV", blog: "Blog", post: "Article", home: "Home" };
const pairs = [];
for (let i = 0; i < rows.length; i += 2) {
  const [a, b] = rows.slice(i, i + 2);
  const { width, round, route } = a;
  assert.deepEqual([width, round, route], [b.width, b.round, b.route]);
  const [original, low] = a.variant === "low" ? [b, a] : [a, b];
  assert.equal(original.variant, "original");
  assert.equal(low.variant, "low");
  pairs.push({ width, route, first: a.variant, original, low });
}
const delta = (group, key) => group.filter((p) => key !== "solid" || (p.low.solid && p.original.solid)).map((p) => p.low[key] - p.original[key]);
const summary = (group) => {
  const stats = { n: group.length };
  for (const key of ["fp", "fcp", "main", "css", "theme", "inter", "icons", "solid", "shifts"]) {
    const values = delta(group, key);
    stats[key] = values.length ? +median(values).toFixed(5) : null;
    if (key === "fcp") stats.earlier = values.filter((v) => v < 0).length;
  }
  return stats;
};
const table = { all: summary(pairs) };
for (const width of [390, 1280]) {
  const group = pairs.filter((p) => p.width === width);
  table[width] = summary(group);
  for (const route of Object.keys(routes)) {
    const cell = group.filter((p) => p.route === route);
    assert(cell.length && cell.length === pairs.length / 12);
    table[width + " " + route] = summary(cell);
  }
}
for (const first of ["original", "low"]) {
  table[first + " first"] = summary(pairs.filter((p) => p.first === first));
  const visits = rows.filter((p) => p.variant === first);
  console.log(first, {
    initial: [...new Set(visits.map((r) => r.initial))],
    last: [...new Set(visits.map((r) => r.last))],
    overflow: visits.filter((r) => r.overflow > 0).length,
    maxShifts: Math.max(...visits.map((r) => r.shifts)),
    lateSheet: visits.filter((r) => Math.max(r.icons, r.scholar, r.academic) > r.fcp).length,
    lateSolid: visits.filter((r) => r.solid > r.fcp).length,
    solid: visits.filter((r) => r.solid).length,
    iconsBeforeFinishes: visits.filter((r) => r.icons < r.css).length,
  });
}
console.table(table);
if (process.argv[3]) {
  const bound = Math.max(100, Math.ceil(Math.max(...delta(pairs, "fcp").map(Math.abs)) / 100) * 100);
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="920" height="420" viewBox="0 0 920 420" role="img" aria-labelledby="title desc">',
    '<title id="title">Time to first content with lower icon priority</title>',
    '<desc id="desc">One dot per cold-load pair, left if lowering priority made content appear sooner. Each vertical bar is the median change.</desc>',
    '<rect width="920" height="420" fill="#fffdf8"/>',
    '<g font-family="system-ui, sans-serif" fill="#253644" font-size="15">',
    '<text x="28" y="38" font-weight="650" font-size="22">When did the first text or image appear?</text>',
    '<text x="28" y="66">Each dot compares two visits to the same page. The short bar marks the median difference.</text>',
  ];
  for (const [j, route] of Object.keys(routes).entries()) {
    svg.push('<text x="28" y="' + (160 + 40 * j) + '">' + routes[route] + "</text>");
  }
  for (const [i, width] of [390, 1280].entries()) {
    const middle = 318 + 389 * i;
    const x = (value) => Math.round(middle + (154 * value) / bound);
    svg.push('<g text-anchor="middle"><text x="' + middle + '" y="105" font-weight="650">' + width + " px wide</text>");
    for (const tick of [-bound, 0, bound]) {
      const coord = x(tick);
      svg.push(
        '<path d="M' + coord + ' 137v235" stroke="' + (tick ? "#e3e3db" : "#86969a") + '"/>',
        '<text x="' + coord + '" y="129" font-size="13">' + (tick > 0 ? "+" : "") + tick + " ms</text>"
      );
    }
    for (const [j, route] of Object.keys(routes).entries()) {
      const values = delta(
        pairs.filter((p) => p.width === width && p.route === route),
        "fcp"
      );
      const y = 155 + 40 * j;
      svg.push('<path d="M' + x(-bound) + " " + y + 'h308" stroke="#e3e3db"/>');
      for (const [k, v] of values.entries()) {
        svg.push(
          '<circle cx="' +
            x(v) +
            '" cy="' +
            (y + (k - (values.length - 1) / 2) * 6) +
            '" r="4.2" fill="' +
            (v > 0 ? "#b74419" : v < 0 ? "#007676" : "#596970") +
            '"><title>' +
            v +
            " ms</title></circle>"
        );
      }
      svg.push('<path d="M' + x(median(values)) + " " + (y - 14) + 'v28" stroke="#253644" stroke-width="3"/>');
    }
    svg.push(
      '<text x="' + (middle - 85) + '" y="399" fill="#007676">Earlier</text><text x="' + (middle + 85) + '" y="399" fill="#b74419">Later</text></g>'
    );
  }
  svg.push("</g></svg>");
  fs.writeFileSync(process.argv[3], svg.join("\n") + "\n");
}
