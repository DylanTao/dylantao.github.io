// Print the same table from the archived CSV or from the raw run.
const fs = require("node:fs"),
  path = require("node:path");
const { median, ROUTES } = require(path.resolve("bin/site_probe_lib.cjs"));
const csv = process.argv[2] || path.join(__dirname, "visits.csv");
const [columns, ...lines] = fs
  .readFileSync(csv, "utf8")
  .trim()
  .split(/\r?\n/)
  .map((line) => line.split(","));
const records = lines.map((line) => Object.fromEntries(columns.map((name, i) => [name, line[i]])));
function mid(rows, key) {
  const values = rows.map((r) => Number(r[key]));
  return median(values).toLocaleString("en-US");
}
const grid = [
  "| Page | First bytes | Repeat bytes | Repeat hits / resources | First paint (ms) | Repeat paint (ms) |",
  "|---|---:|---:|---:|---:|---:|",
];
for (const name of new Set(records.map((r) => r.name))) {
  const byName = records.filter((r) => r.name === name);
  const cold = byName.filter((r) => r.visit === "cold"),
    warm = byName.filter((r) => r.visit === "repeat");
  grid.push(
    "| " +
      [
        ROUTES[name].label,
        mid(cold, "total"),
        mid(warm, "total"),
        mid(warm, "hits") + " / " + mid(warm, "assets"),
        mid(cold, "paintMs"),
        mid(warm, "paintMs"),
      ].join(" | ") +
      " |"
  );
}
console.log(grid.join("\n"));
