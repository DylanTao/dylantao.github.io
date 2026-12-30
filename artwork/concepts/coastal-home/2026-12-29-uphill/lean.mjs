// Evaluate each plant in the same coastal wind as the visitor. Run from the repo root.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const moduleAt = (name) => import(pathToFileURL(resolve("assets/js/home-scene", name)));
const { FLORA_SWAY, sampleFloraSway } = await moduleAt("plant-motion.mjs");
const { createCoastWind } = await moduleAt("wind-field.mjs");
const [, , root, ...walks] = process.argv;
const buffer = readFileSync(resolve(root, "roots.bin"));
const roots = new Float32Array(buffer.buffer, buffer.byteOffset, buffer.length / 4);
const profiles = [null, FLORA_SWAY.grass, FLORA_SWAY.sage];
const moved = new Float32Array((roots.length / 5) * 3);
const bend = [];
for (const walk of walks) {
  const [minute, seconds] = walk.split(",").map(Number);
  const wind = createCoastWind({ minute, seconds });
  for (let i = 0, j = 0; i < roots.length; i += 5, j += 3) {
    const x = roots[i],
      y = roots[i + 1],
      z = roots[i + 2],
      weight = roots[i + 3] ** 2;
    const profile = profiles[roots[i + 4]];
    if (!profile || !weight || minute < 0) {
      moved.set(roots.subarray(i, i + 3), j);
      continue;
    }
    sampleFloraSway([x, z, -y], profile, { wind, seconds }, bend);
    moved[j] = x + weight * bend[0];
    moved[j + 1] = y - weight * bend[2];
    moved[j + 2] = z + weight * bend[1];
  }
  writeFileSync(resolve(root, walk + ".bin"), moved);
}
