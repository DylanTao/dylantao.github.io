const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict"),
  { PNG } = require("pngjs");
const output = process.env.OUT;
const summary = [],
  frames = [];
for (const track of ["approach", "crossing"]) {
  const root = track === "approach" ? output : path.join(output, "second");
  const n = track === "approach" ? 8 : 17;
  for (const kind of ["native", "mm"]) {
    const records = [];
    for (const first of ["gl", "gpu"]) {
      const run =
        first +
        "-" +
        kind +
        (track === "approach" && kind === "mm" && first === "gpu" && fs.existsSync(path.join(root, "gpu-mmx", "result.json")) ? "x" : "");
      const file = path.join(root, run, "result.json");
      const report = JSON.parse(fs.readFileSync(file));
      assert(report.first === first && report.millimeter === (kind === "mm") && report.checks.length === n);
      records.push(report.checks);
      const over = report.checks.reduce((s, t) => s + t.over, 0),
        miss = report.checks.reduce((s, t) => s + t.miss, 0);
      for (const t of report.timings)
        summary.push({
          track,
          kind,
          first,
          api: t.api,
          firstDrawMs: t.first,
          perDraw8Ms: t.warm.median,
          p95PerDraw8Ms: t.warm.p95,
          perDraw1Ms: t.serial.median,
          overTwo: over,
          coverageMiss: miss,
          maxError: Math.max(...report.checks.map((t) => t.peak)),
          mirrorBytes: report.bytes.reflections,
          geometryBytes: report.bytes.geometry,
        });
      if (first === "gl")
        report.checks.forEach((t, i) =>
          frames.push({
            track,
            kind,
            i,
            waterPixels: t.covered,
            overTwo: t.over,
            coverageMiss: t.miss,
            peak: t.peak,
            waterMAE: t.waterMae,
            motion: t.motion,
            changeMAE: t.deltaMae,
          })
        );
    }
    assert.deepEqual(records[0], records[1]);
  }
  const marks = [0, Math.floor(n / 2), n - 1];
  for (const id of marks) {
    const read = (variant) => PNG.sync.read(fs.readFileSync(path.join(root, "gl-" + variant, "gl" + id + ".png"))).data;
    const a = read("native"),
      b = read("mm");
    let count = 0,
      peak = 0,
      covered = 0,
      edges = 0;
    for (let i = 0; i < a.length; i += 4) {
      edges += a[i + 3] !== b[i + 3];
      if (!a[i + 3] || !b[i + 3]) continue;
      covered++;
      const d = Math.max(...[0, 1, 2].map((j) => Math.abs(a[i + j] - b[i + j])));
      peak = Math.max(peak, d);
      count += d > 2;
    }
    console.log(track, id, { edges, count, covered, peak });
  }
}
for (const [name, rows] of Object.entries({ summary, frames })) {
  const csv = [Object.keys(rows[0]), ...rows.map((r) => Object.values(r))].map((v) => v.join(",")).join("\n") + "\n";
  fs.writeFileSync(path.join(output, name + ".csv"), csv);
  if (name === "summary") console.log(csv);
}
