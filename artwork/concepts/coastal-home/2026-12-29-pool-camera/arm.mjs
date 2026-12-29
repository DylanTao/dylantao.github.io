// From the repository root, after camera.py -- ... --prepare.
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const { collisionBounds, createCollisionGrid, cameraArm } = await import(pathToFileURL(resolve("assets/js/home-scene/camera.mjs")));
const dir = process.argv[2],
  home = JSON.parse(readFileSync("assets/models/home/manifest.json"));
const { target } = home.infinityPool.activity.camera;
for (const name of ["stratum", "wing", "lantern"]) {
  const { faces, queries, guards } = JSON.parse(readFileSync(join(dir, name + ".json")));
  const test = (protect) => {
    const grid = createCollisionGrid(collisionBounds(home));
    for (const tri of faces) grid.addTriangle(...tri);
    if (protect) for (const [lo, hi] of guards) grid.addSolid(lo, hi);
    grid.finish();
    return queries.map(([yaw, pitch, radius]) => {
      const length = cameraArm(grid, null, target, yaw, pitch, radius);
      assert(length > 0 && length <= radius);
      return length;
    });
  };
  const plain = test(false);
  const result = guards.length ? test(true) : plain;
  writeFileSync(join(dir, name + "-arm.json"), JSON.stringify({ queries, result, plain }));
  console.log(name, "triangles", faces.length, "probes", queries.length, "minimum", Math.min(...result));
}
