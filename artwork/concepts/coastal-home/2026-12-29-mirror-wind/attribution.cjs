// Attribute every original silhouette difference to a source mesh. This is
// an independent CPU test at the discrepant pixels, not a full-scene renderer.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { resolve, join } = require("node:path");
const { pathToFileURL } = require("node:url");
const root = resolve(process.env.SITE_ROOT || ".");
const inputs = resolve(process.env.CAPTURES);
const decode = (s, T = Float32Array) => {
  const b = Buffer.from(s, "base64");
  return new T(b.buffer, b.byteOffset, b.length / 4);
};
const read = (file) => {
  const b = fs.readFileSync(file);
  return new Float32Array(b.buffer, b.byteOffset, b.length / 4);
};
const threshold = 0.99998;
async function main() {
  const { annotate } = await require("./inputs.cjs")(root);
  const { sampleFloraSway, floraSwayProfile } = await import(pathToFileURL(join(root, "assets/js/home-scene/plant-motion.mjs")));
  const { Matrix4 } = await import(pathToFileURL(join(root, "assets/js/three.module.min.js")));
  const rows = ["route,frame,mesh,original_only,replay_only"];
  for (const [route, index] of [
    ["posed", 0],
    ["posed", 2],
    ["posed", 7],
    ["other", 0],
    ["other", 16],
  ]) {
    const dir = join(inputs, route, "captures");
    const previous = read(join(dir, "forward-gl-" + index + ".bin"));
    const live = read(join(dir, index + ".depth"));
    const changed = [];
    for (let k = 0; k < live.length; k++)
      if (live[k] < threshold !== previous[k] < threshold) {
        changed.push({ x: (k % 384) + 0.5, y: Math.floor(k / 384) + 0.5, k });
      }
    if (!changed.length) continue;
    const frame = JSON.parse(fs.readFileSync(join(dir, index + ".json")));
    annotate(frame, 27);
    const counts = new Map();
    for (const draw of frame.draws) {
      const g = frame.arrays[draw.geometry];
      if (!g.flora) continue;
      assert(draw.instances === 1 && !draw.matrices && draw.write && draw.side === 2 && draw.start === 0);
      const profile = floraSwayProfile(g.flora.material);
      const matrix = new Matrix4().fromArray(frame.projection).multiply(new Matrix4().fromArray(draw.transform));
      const t = Float32Array.from(matrix.elements);
      const vertices = decode(g.positions),
        uv = decode(g.flora.weight),
        indices = decode(g.index, Uint32Array);
      assert.equal(indices.length, draw.count);
      const bend = [0, 0, 0];
      for (const mode of ["still", "bent"]) {
        // Raster sample positions snapped to 1/256 of a pixel (D3D11).
        const pts = new Float64Array(vertices.length);
        for (let i = 0; i < vertices.length; i += 3) {
          if (mode === "bent") sampleFloraSway(vertices.subarray(i, i + 3), profile, {}, bend);
          const w = uv[i / 3] ** 2;
          const [x, y, z] = [0, 1, 2].map((j) => Math.fround(vertices[i + j] + w * bend[j]));
          const row = (j) =>
            Math.fround(Math.fround(Math.fround(Math.fround(t[j] * x) + Math.fround(t[j + 4] * y)) + Math.fround(t[j + 8] * z)) + t[j + 12]);
          const cw = row(3);
          assert(cw > 0);
          pts[i] = Math.round(256 * (192 + (192 * row(0)) / cw)) / 256;
          pts[i + 1] = Math.round(256 * (192 + (192 * row(1)) / cw)) / 256;
          pts[i + 2] = (0.5 * row(2)) / cw + 0.5;
        }
        for (let j = 0; j < indices.length; j += 3) {
          const a = indices[j] * 3,
            b = indices[j + 1] * 3,
            c = indices[j + 2] * 3;
          const x = pts[a],
            y = pts[a + 1];
          const left = Math.min(x, pts[b], pts[c]),
            right = Math.max(x, pts[b], pts[c]),
            top = Math.min(y, pts[b + 1], pts[c + 1]),
            bottom = Math.max(y, pts[b + 1], pts[c + 1]);
          const bx = pts[b] - x,
            by = pts[b + 1] - y,
            cx = pts[c] - x,
            cy = pts[c + 1] - y;
          const area = bx * cy - by * cx;
          if (!area) continue;
          for (const q of changed) {
            if (q.x < left || q.x > right || q.y < top || q.y > bottom) continue;
            const dx = q.x - x,
              dy = q.y - y;
            const u = (dx * cy - dy * cx) / area,
              v = (bx * dy - by * dx) / area;
            if (u < 0 || v < 0 || u + v > 1) continue;
            const depth = (1 - u - v) * pts[a + 2] + u * pts[b + 2] + v * pts[c + 2];
            if (depth >= 0 && depth < Math.min(q[mode]?.depth ?? 1, threshold)) q[mode] = { depth, name: g.flora.name };
          }
        }
      }
    }
    for (const q of changed) {
      assert.equal(!!q.still, previous[q.k] < threshold, JSON.stringify(q));
      assert.equal(!!q.bent, live[q.k] < threshold, JSON.stringify(q));
      const mesh = (q.still || q.bent).name;
      const count = counts.get(mesh) || [0, 0];
      count[q.still ? 1 : 0]++;
      counts.set(mesh, count);
    }
    for (const [mesh, count] of counts) rows.push([route, index, mesh, ...count].join(","));
  }
  fs.writeFileSync(join(process.env.OUT, "attribution.csv"), rows.join("\n") + "\n");
  console.log(rows.join("\n"));
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
