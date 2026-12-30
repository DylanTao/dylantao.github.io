// Node 24. Usage: node rounding.cjs <stone-set> <coast-loop/pilot>
// Optional final argument omitted for a numerical host check without a GPU run.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const [stone, pilot] = process.argv.slice(2);
const digest = (b) => createHash("sha256").update(b).digest("hex");
const read = (...p) => fs.readFileSync(path.join(...p));
const half = new Float16Array(new Uint16Array(Array.from({ length: 0x7c00 }, (_, i) => i)).buffer);
const adjacent = new Uint32Array(1),
  scalar = new Float32Array(adjacent.buffer);
function subnormal(x) {
  const a = Math.abs(x) * 2 ** 24,
    b = Math.floor(a);
  return Math.sign(x) * (b + Number(a - b > 0.5 || (a - b === 0.5 && b & 1))) * 2 ** -24;
}
function check(floats) {
  const u = new Uint32Array(floats.buffer, floats.byteOffset, floats.length);
  const rounded = new Float16Array(floats);
  let up = 0;
  for (let k = 0; k < floats.length; k++) {
    const x = floats[k],
      bits = u[k];
    if (!(Math.abs(x) <= 65504)) throw Error("Non-finite or out of range");
    adjacent[0] = (bits + 4095 + ((bits >>> 13) & 1)) & 0xffffe000;
    const candidate = Math.abs(x) < 2 ** -14 ? subnormal(x) : scalar[0];
    if (!Object.is(candidate, rounded[k])) throw Error("Number mismatch at " + k);
    up += Number(x < rounded[k]);
  }
  return { rounded, up };
}
// All finite signed halfs and each interval midpoint with one adjacent
// binary32 value on each side. Includes both zeros and the normal boundary.
const values = [];
for (let i = 0; i < half.length; i++) {
  const lower = half[i];
  values.push(lower, -lower);
  if (i + 1 === half.length) break;
  scalar[0] = (lower + half[i + 1]) / 2;
  const mid = adjacent[0];
  for (let delta = -1; delta <= 1; delta++) {
    adjacent[0] = mid + delta;
    values.push(scalar[0], -scalar[0]);
  }
}
check(new Float32Array(values));
const records = pilot ? JSON.parse(read(pilot, "run.json")).checks : [];
const rows = [];
for (const n of [2, 3]) {
  for (let i = 0; i < 4; i++) {
    const input = read(stone, "join" + n, i + "-gpu-lit");
    const floats = new Float32Array(input.buffer, input.byteOffset, input.length / 4);
    const { rounded, up } = check(floats);
    const row = { n, i, channels: floats.length, up };
    if (pilot && n === 2) {
      const l = records.find((r) => r.i === i && r.key === "lit"),
        a = records.find((r) => r.i === i && r.key === "air");
      assert.equal(digest(input), l.actual);
      assert.equal(l.actual, l.original);
      const old = read(stone, "air" + n, i + "-gpu-air"),
        observed = read(pilot, a.k + "-air");
      assert.equal(digest(old), a.original);
      assert.equal(digest(observed), a.actual);
      const reference = new Uint16Array(old.buffer, old.byteOffset, old.length / 2);
      const trial = new Uint16Array(observed.buffer, observed.byteOffset, observed.length / 2);
      const steps = {};
      let mismatches = 0,
        other = 0;
      for (let j = 0; j < floats.length; j++) {
        if (reference[j] === trial[j]) continue;
        const shift = trial[j] - reference[j];
        steps[shift] = (steps[shift] || 0) + 1;
        mismatches++;
        if (!(floats[j] < rounded[j])) other++;
      }
      assert.equal(mismatches, a.different || 0);
      Object.assign(row, { steps, mismatches, other });
    }
    rows.push(row);
  }
}
console.log(JSON.stringify({ boundaryCases: values.length, channelsChecked: rows.reduce((a, r) => a + r.channels, 0), rows }, null, 2));
