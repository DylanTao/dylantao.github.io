const fs = require("node:fs"),
  assert = require("node:assert/strict");
const output = ".jekyll-cache/visual-qa/duvet";
const { windows, ...result } = JSON.parse(fs.readFileSync(output + "/comparison.json", "utf8"));
assert.equal(result.passed, true);
const round = (x) => Math.round(x * 1000) / 1000;
function summarize(rows) {
  const summary = { updates: rows.length };
  for (const key of ["cover", "normal"]) {
    const costs = rows.map((r) => r[key]).sort((a, b) => a - b);
    summary[key] = {
      mean: round(costs.reduce((a, b) => a + b) / rows.length),
      median: round(costs[Math.ceil(0.5 * rows.length) - 1]),
      p95: round(costs[Math.ceil(0.95 * rows.length) - 1]),
      max: round(costs.at(-1)),
    };
  }
  return summary;
}
result.windows = windows.map(({ rows, ms, ...w }) => ({ ...w, ms: round(ms), ...summarize(rows) }));
for (const mode of ["stock", "packed"]) result[mode] = summarize(windows.filter((w) => !w.warm && w.mode === mode).flatMap((w) => w.rows));
console.log(result.stock, result.packed, result.render, result.transfer);
fs.writeFileSync(output + "/summary.json", JSON.stringify(result, null, 2) + "\n");
const lines = ["window,normal_ms,cover_ms"];
for (let i = 0; i < windows.length; i++) for (const row of windows[i].rows) lines.push([i + 1, round(row.normal), round(row.cover)].join(","));
fs.writeFileSync(output + "/samples.csv", lines.join("\n") + "\n");
