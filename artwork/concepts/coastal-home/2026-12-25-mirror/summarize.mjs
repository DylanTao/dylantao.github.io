// Kept with the mirror study. Summarize two lab logs and optionally plot the actual refresh sequence.
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";

const [standard, small, plot] = process.argv.slice(2);
const mean = (values) => values.reduce((sum, v) => sum + v, 0) / values.length;
const percentile = (values, p) => [...values].sort((a, b) => a - b)[Math.ceil(values.length * p) - 1];
const print = (list) => console.log(list.map((v) => (typeof v === "number" ? Math.round(v * 100) / 100 : v)).join(","));
const labels = { coast: "Coast", gate: "Entrance", water: "Across the cove" };
const rowsByView = new Map();
console.log(
  "mirror_px,view,frames,captures,reuses,draws_mean,mirror_draws_mean,other_draws_mean,mirror_submit_mean_ms,frame_submit_median_ms,interval_median_ms,interval_p95_ms,water_delta_s,shader_pending_frames"
);
for (const file of [standard, small]) {
  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  const groups = lines.filter((line) => line.startsWith("LOG {")).map((line) => JSON.parse(line.slice(4)));
  assert.equal(groups.length, file === standard ? 8 : 12);
  for (const { id, reuse, rows, start, end, seconds } of groups) {
    const column = (i) => rows.map((row) => row[i]);
    const captures = end.captures - start.captures,
      reuses = end.reuses - start.reuses;
    assert.equal(rows.length, 30, id);
    assert.equal(captures + reuses, rows.length, id);
    assert.equal(column(4).filter((v) => v > 0).length, captures, id);
    assert.ok(start.active && end.active && column(7).every((room) => room === "outside"), id);
    assert.ok(seconds[1] > seconds[0] && rows.every((r, i) => i === 0 || r[6] > rows[i - 1][6]), id);
    assert.equal(start.width, end.width);
    if (reuse) {
      const key = labels[id.split("-")[0]] + " / " + start.width + " px";
      rowsByView.set(key, [...(rowsByView.get(key) || []), ...column(4)]);
    } else assert.equal(reuses, 0);
    print([
      start.width,
      id,
      rows.length,
      captures,
      reuses,
      mean(column(3)),
      mean(column(4)),
      mean(rows.map((r) => r[3] - r[4])),
      mean(column(5)),
      percentile(column(2), 0.5),
      percentile(column(1), 0.5),
      percentile(column(1), 0.95),
      seconds[1] - seconds[0],
      column(8).filter(Boolean).length,
    ]);
  }
}
if (plot) {
  const bars = [...rowsByView]
    .map(([label, values], i) => {
      const cells = values
        .map(
          (draws, k) => `<rect x="${268 + 14 * k + (k >= 30 ? 14 : 0)}" y="0" width="11" height="29" rx="2" fill="${draws ? "#235973" : "#f3994b"}"/>`
        )
        .join("");
      return `<g transform="translate(0 ${119 + 53 * i})"><text x="32" y="22">${label}</text>${cells}<text x="1152" y="22">${values.filter(Boolean).length}/60</text></g>`;
    })
    .join("");
  writeFileSync(
    plot,
    `<svg xmlns="http://www.w3.org/2000/svg" width="1260" height="406" viewBox="0 0 1260 406">
  <rect width="1260" height="406" fill="#fbf9f2"/>
  <g fill="#1d3b46" font-family="Arial" font-size="20">
  <text x="32" y="50" font-weight="bold" font-size="31">Mirror draws with a 90 ms limit</text>
  <text x="32" y="86">Two blocks of 30 frames each. Every control block redrew the reflection on all 30 frames.</text>
  <rect x="912" y="31" width="19" height="19" fill="#235973"/><text x="940" y="48">Redrawn</text>
  <rect x="1065" y="31" width="19" height="19" fill="#f3994b"/><text x="1093" y="48">Reused</text>
  ${bars}</g></svg>\n`
  );
}
