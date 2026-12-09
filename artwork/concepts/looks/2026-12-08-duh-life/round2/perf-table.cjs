// The perf table, per act and look over the rounds: the longest frame (worst round and the other), the
// mean frame, frames over 33.4 ms, and Duh's own dearest frame with where its time went.
// node perf-table.cjs <label>
const fs = require("fs"),
  path = require("path");
const label = process.argv[2] || "after";
const j = JSON.parse(fs.readFileSync(path.join(__dirname, `perf-${label}.json`), "utf8"));
const groups = new Map();
for (const r of j.rounds) {
  const k = `${r.look}|${r.act}`;
  if (!groups.has(k)) groups.set(k, []);
  groups.get(k).push(r);
}
let md = `# Every act at ${j.width}px with the CPU slowed 4x (${label})\n\nHeadless Chromium at 60 Hz, device pixel ratio 1 as in round one, duh on the studio's floor; ${
  j.rounds.length / groups.size
} rounds. The page's frame intervals while each act plays (requestAnimationFrame), and duh's own dearest frame (its script's share of a frame) with where that time went. The machine was shared with other builders' browsers while this ran (processor load 85 to 97%), so a long frame can be the host's and not the page's: duh's own share is the column that is duh's.\n\n| look | act | longest frame ms (each round) | mean frame ms | frames over 33.4 ms | duh's own dearest frame ms (where) |\n| --- | --- | --- | --- | --- | --- |\n`;
for (const [k, list] of groups) {
  const [look, act] = k.split("|");
  const w = list.map((r) => r.duhWorst || { ms: 0 }).sort((a, b) => b.ms - a.ms)[0];
  const where = Object.entries(w)
    .filter(([n, v]) => !["ms", "act", "state"].includes(n) && v >= 1)
    .map(([n, v]) => `${n} ${v}`)
    .join(", ");
  const mean = list.reduce((a, r) => a + r.mean, 0) / list.length;
  md += `| ${look} | ${act}${list.every((r) => r.played) ? "" : " (did not play)"} | ${list.map((r) => r.longest).join(" / ")} | ${mean.toFixed(2)} | ${list.map((r) => r.over33).join(" / ")} | ${w.ms}${where ? ` (${where})` : ""} |\n`;
}
fs.writeFileSync(path.join(__dirname, `perf-${label}-table.md`), md);
console.log(md);
