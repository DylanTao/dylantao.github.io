// More deliberately awkward corners than the entrance happens to contain.
const { execFileSync } = require("node:child_process");
const { readFileSync } = require("node:fs");
const assert = require("node:assert/strict");
const source = "assets/js/home-scene/colliders.mjs";
const moduleFor = (s) => import("data:text/javascript;base64," + s.toString("base64"));
(async () => {
  const modules = await Promise.all([moduleFor(execFileSync("git", ["show", "4576265c6d:" + source])), moduleFor(readFileSync(source))]);
  let state = 29272;
  const random = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 2 ** 32;
  let triangles = 0,
    fields = 0;
  const near = [0, 1e-16, -1e-16, 5e-14, -5e-14, 1e-11, -1e-11];
  for (const cell of [0.1, 0.108, 0.125])
    for (let batch = 0; batch < 32; batch++) {
      const maps = modules.map(({ createWalkField }) => createWalkField({ min: [-2, -2, -2], max: [2, 2, 2], cell }));
      for (let t = 0; t < 256; t++) {
        const x = 2 * random() - 1,
          y = random() - 0.5,
          z = 2 * random() - 1,
          size = cell * (1 + Math.floor(15 * random())),
          epsilon = near[t % near.length];
        const edge = size * (1 + epsilon);
        const height = cell * 0.5 * (1 + epsilon);
        const corners = [
          [
            [x, y, z],
            [x + size, y, z],
            [x + size * 0.5, y + height, z],
          ],
          [
            [x, y, z],
            [x + edge, y, z],
            [x + size * 0.5, y + size * Math.sqrt(0.75), z],
          ],
          [
            [x, y, z],
            [x, y + epsilon, z],
            [x + epsilon, y, z + epsilon],
          ],
          [
            [x, y, z],
            [x + size, y, z],
            [x, y + edge, z],
          ],
          [
            [x, y, z],
            [x, y, z + cell * 20 * (1 + epsilon)],
            [x + height, y, z],
          ],
        ][t % 5];
        for (let turn = 0; turn < 3; turn++) {
          for (const map of maps) map.addTriangle(...corners.flat(), t % 9 === 0 ? 0.05 : 0, (t % 4) + 1);
          corners.push(corners.shift());
          triangles++;
        }
      }
      const [a, b] = maps.map((m) => m.snapshot());
      assert.deepEqual(a.stats, b.stats);
      for (const k of ["lo", "hi", "surface", "count"]) assert(Buffer.from(a[k].buffer).equals(Buffer.from(b[k].buffer)), k + " " + batch);
      fields++;
    }
  console.log({ triangles, fields });
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
