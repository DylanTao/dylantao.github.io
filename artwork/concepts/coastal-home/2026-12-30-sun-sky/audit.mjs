// CPU-only archive checks, no raw binary assets required.
import fs from "node:fs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { shaders } from "./stage.mjs";
const read = (name) => JSON.parse(fs.readFileSync(new URL(name, import.meta.url), "utf8").replace(/^\ufeff/, ""));
const measures = read("measures.json");
const sha = (s) => createHash("sha256").update(s).digest("hex");
const phases = ["first", "second", "third", "fourth", "fifth", "plane"];
for (const [i, name] of phases.entries()) {
  const { lit, atlas } = measures[name];
  const source = shaders(i + 1);
  for (const [key, v] of Object.entries(source)) if (v !== undefined) assert.equal(sha(v), atlas[key], key + " " + name);
  assert.equal(atlas.reference, measures.first.atlas.reference);
  assert.equal(atlas.atlas, atlas.repeat);
  assert.notEqual(atlas.atlas, atlas.control);
  assert.equal(atlas.limit, 1 / 1024);
  assert.equal(atlas.total.alpha, 0);
  assert(atlas.total.noLandOver > 100);
  assert.equal(atlas.layers.length, 11);
  assert.equal(
    atlas.layers.reduce((n, r) => n + r.n, 0),
    532992
  );
  assert.equal(atlas.total.n, 532992);
  assert.equal(
    atlas.layers.reduce((n, r) => n + r.over, 0),
    atlas.total.over
  );
  assert.equal(Math.max(...atlas.layers.map((r) => r.peak)), atlas.total.peak);
  assert.deepEqual(
    lit.map((r) => r.pose),
    [0, 1, 2, 3]
  );
  assert.equal(
    lit.slice(0, 3).reduce((n, r) => n + r.n, 0),
    2208927
  );
  for (const r of lit) assert(!r.over && !r.skyMismatch && !r.idMismatch && r.peak <= atlas.limit && r.controlOver > 0);
  console.log(i + 1, name, atlas.total.over, "over 1/1024, peak", atlas.total.peak);
}
assert.equal(measures.second.atlas.atlas, measures.third.atlas.atlas);
for (const name of ["ray.json", "fused.json"]) {
  const result = read(name);
  for (const field of ["ground", "canopy"]) assert(result[field].stats.every((r) => !r.changed));
  const [sea, terrain, direction, hit] = result.ray.stats;
  assert.equal(direction.changed, 0);
  if (name === "ray.json") assert(hit.changed === 85 && result.ray.near === 85 && result.ray.sea === 85);
  else assert(!hit.changed && !sea.changed && !terrain.over);
}
assert.equal(measures.plane.atlas.total.over, 0);
