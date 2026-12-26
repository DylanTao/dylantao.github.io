// Preserve the frame population, including frames without cloth work.
const fs = require("node:fs"),
  assert = require("node:assert/strict");
const output = ".jekyll-cache/visual-qa/duvet";
const records = ["", "-transitions"].map((suffix) => JSON.parse(fs.readFileSync(output + suffix + "/runs.json", "utf8")));
for (const record of records) {
  assert.deepEqual(record.errors, []);
  assert.deepEqual(record.modules, records[0].modules);
  assert(record.runs.some((r) => r.label === "reduced"));
}
const { modules, browser } = records[0];
const runs = records.flatMap((record, i) => record.runs.map((r) => ({ ...r, pass: i + 1 })));
const active = ["sleep", "resumed", "return"];
const round = (x) => Math.round(x * 1000) / 1000;
const sum = (rows, k) => rows.reduce((s, r) => s + r[k], 0);
function summary(label, rows, ms) {
  const result = {
    label,
    durationMs: round(ms),
    frames: rows.length,
    moving: sum(rows, "moving"),
    updates: sum(rows, "updates"),
    resets: sum(rows, "resets"),
  };
  if (rows.length === 0) return result;
  for (const key of ["cover", "advance", "write", "normals", "facade", "shades"]) {
    const samples = rows.map((r) => r[key]).sort((a, b) => a - b);
    const q = (p) => samples[Math.ceil(p * samples.length) - 1];
    result[key] = { mean: round(sum(rows, key) / rows.length), median: round(q(0.5)), p95: round(q(0.95)), max: round(q(1)) };
  }
  if (sum(rows, "cover")) result.normalsPct = round((100 * sum(rows, "normals")) / sum(rows, "cover"));
  return result;
}
const results = runs.map((r) => ({
  ...summary(r.label, r.rows, r.ms),
  pass: r.pass,
  room: r.begin.room,
  endRoom: r.end.room,
  activity: r.begin.activity,
}));
const live = runs.filter((r) => active.includes(r.label));
const rows = live.flatMap((r) => r.rows);
if (rows.length) results.push(summary("active", rows, sum(live, "ms")));
for (const pass of [1, 2]) {
  const selection = live.filter((r) => r.pass === pass);
  results.push(
    summary(
      "pass" + pass,
      selection.flatMap((r) => r.rows),
      sum(selection, "ms")
    )
  );
}
for (const [name, min, max] of [
  ["to20ms", 0, 0.02],
  ["20to40ms", 0.02, 0.04],
  ["over40ms", 0.04, Infinity],
]) {
  const batch = rows.filter((r) => r.delta > min && r.delta <= max);
  if (batch.length) results.push(summary(name, batch, sum(batch, "delta") * 1000));
}
console.table(
  results.map((r) => [
    r.label,
    r.frames,
    r.updates,
    r.resets,
    r.moving,
    r.cover?.mean,
    r.cover?.median,
    r.cover?.p95,
    r.advance?.mean,
    r.write?.mean,
    r.normals?.mean,
    r.normals?.p95,
    r.normalsPct,
    r.facade?.mean,
    r.shades?.mean,
  ])
);
const system = { browser, modules, renderer: runs[0].begin.renderer, avatar: runs[0].begin.avatar };
fs.writeFileSync(output + "/results.json", JSON.stringify({ system, results }, null, 2) + "\n");
const lines = ["pass,sample,moving,delta_ms,updates,resets,cover_ms,advance_ms,write_ms,normals_ms,facade_ms,shades_ms"];
for (const { pass, label, rows } of runs)
  for (const r of rows)
    lines.push(
      [
        pass,
        label,
        +r.moving,
        round(r.delta * 1000),
        r.updates,
        r.resets,
        ...["cover", "advance", "write", "normals", "facade", "shades"].map((k) => round(r[k])),
      ].join(",")
    );
fs.writeFileSync(output + "/frames.csv", lines.join("\n") + "\n");
