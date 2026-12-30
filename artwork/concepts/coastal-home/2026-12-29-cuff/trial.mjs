// Node, from site root. Write temporary variants and comparison results to an external directory.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
const out = resolve(process.env.OUT);
const study = process.argv[2] || "artwork/concepts/coastal-home/2026-12-29-shoulder";
const patch = readFileSync(new URL("cuff.mjs", import.meta.url), "utf8");
const rows = (s) =>
  s
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((line) => line.split(","))
    .filter((v) => v[0] === "lizard");
const table = [["source", "action", "samples", "peakBefore", "peakAfter", "worstIncrease", "peakStretchBeforeMm", "peakStretchAfterMm"]];
for (const [script, baseline, anchor, args] of [
  ["shoulder", "actions", "sample = probe(actor)", ["24", "lizard"]],
  ["inside", "views", "new T.Group().add(actor);", []],
]) {
  const file = join(out, script + "-adjusted.mjs"),
    src = readFileSync(join(study, script + ".mjs"), "utf8");
  assert.equal(src.split(anchor).length, 2);
  const check = "if(easeCuff(actor)!==2241)throw Error('Changed input');";
  const injected = script === "shoulder" ? "sample = (()=>{" + check + "return probe(actor)})()" : anchor + check;
  writeFileSync(file, patch + "\n" + src.replace(anchor, injected));
  const after = rows(execFileSync(process.execPath, ["--no-warnings", file, ...args], { encoding: "utf8" }));
  const before = rows(
    script === "inside"
      ? readFileSync(join(study, baseline + ".csv"), "utf8")
      : execFileSync(process.execPath, ["--no-warnings", join(study, "shoulder.mjs"), ...args], { encoding: "utf8" })
  );
  assert.equal(after.length, before.length);
  const groups = new Map();
  for (const [i, b] of before.entries()) {
    const a = after[i],
      isView = script === "inside";
    assert.deepEqual(b.slice(0, isView ? 3 : 6), a.slice(0, isView ? 3 : 6));
    const name = isView ? "view," + a[2] : a[1] + "," + a[2];
    if (!groups.has(name)) groups.set(name, []);
    const k = isView ? 5 : 6;
    groups.get(name).push([+b[k], +a[k], +a[k] - b[k], +b[12], +a[12]]);
    if (isView) assert.equal(+a[4], 0);
    else if (+a[k] > +b[k]) console.log(name, a[3], b[k], a[k]);
  }
  for (const [name, list] of groups) {
    const peaks = [0, 1, 2, 3, 4].map((k) => Math.max(...list.map((row) => row[k])));
    if (script === "inside") {
      peaks[3] = "";
      peaks[4] = "";
    }
    table.push([...name.split(","), list.length, ...peaks]);
  }
}
writeFileSync(join(out, "matrix.csv"), table.map((row) => row.join(",")).join("\n") + "\n");
