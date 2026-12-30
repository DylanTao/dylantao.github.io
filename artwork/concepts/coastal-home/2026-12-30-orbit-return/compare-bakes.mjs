// Compare two outputs from bin/bake_coastal_static_light.cjs with the same inputs.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { decodeStaticLightArrays } from "../../../../assets/js/home-scene/static-light-cache-codec.mjs";

const files = process.argv.slice(2);
assert.equal(files.length, 2, "Supply two static-light-field.json files");
const [first, second] = files.map((f) => JSON.parse(readFileSync(f, "utf8")));
const { practicalSources, raysPerProbe } = JSON.parse(first.configuration);
const count = first.probes.length;
function decode(s) {
  const arrays = decodeStaticLightArrays(s, count * (3 + practicalSources.length) * 12, count * raysPerProbe * 4);
  assert.ok(arrays);
  return arrays;
}
for (const key of ["signature", "probes", "configuration", "loungeSolarGeometry"]) assert.deepEqual(first[key], second[key], key);
assert.deepEqual(first.statistics.trace, second.statistics.trace);
const a = decode(first),
  b = decode(second);
for (const key of ["moments", "transport"]) {
  assert.deepEqual(a[key], b[key], key);
  console.log(a[key].length, key, "values match");
}
console.log(first.statistics.trace);
