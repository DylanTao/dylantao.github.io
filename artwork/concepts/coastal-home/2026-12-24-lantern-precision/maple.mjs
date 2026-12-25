// A closed-contour experiment on one real maple leaf. No training or custom rasterizer required.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { mapleGeometries } from "../../../../assets/js/home-scene/garden-maple.mjs";
import { Vector3 } from "../../../../assets/js/three.module.min.js";
const dir = resolve(import.meta.dirname, "../../../../.jekyll-cache/visual-qa/lantern-precision");
mkdirSync(dir, { recursive: true });
const { leaves } = mapleGeometries();
const at = (n) => new Vector3().fromBufferAttribute(leaves.getAttribute("position"), n);
const axis = at(7).sub(at(0));
const scale = axis.length();
axis.normalize();
const normal = new Vector3().fromBufferAttribute(leaves.getAttribute("normal"), 0);
const side = normal.cross(axis);
assert.equal(leaves.index.getX(14 * 3), 15, "Expected a centre and fourteen rim vertices");
const outline = Array.from({ length: 14 }, (_, i) => {
  const v = at(i + 1).sub(at(0));
  return [v.dot(side) / scale, -v.dot(axis) / scale];
});
const length = [0];
outline.forEach(([x, y], i) => {
  const [u, v] = outline[(i + 1) % outline.length];
  length.push(length.at(-1) + Math.hypot(u - x, v - y));
});
const count = 512;
const samples = Array.from({ length: count }, (_, i) => {
  const d = (length.at(-1) * i) / count;
  const j = length.findIndex((s) => s > d) - 1;
  const f = (d - length[j]) / (length[j + 1] - length[j]);
  return outline[j].map((x, k) => x + (outline[(j + 1) % outline.length][k] - x) * f);
});
const angle = (i, k) => (2 * Math.PI * i * k) / count;
function fit(harmonics) {
  const coords = [0, 1].map((dim) => {
    const sum = (fn, k) => samples.reduce((v, p, i) => v + p[dim] * fn(angle(i, k)), 0) / count;
    const dc = Math.fround(sum(Math.cos, 0));
    const terms = Array.from({ length: harmonics }, (_, k) => [Math.fround(2 * sum(Math.cos, k + 1)), Math.fround(2 * sum(Math.sin, k + 1))]);
    return (i) => terms.reduce((v, [a, b], k) => v + a * Math.cos(angle(i, k + 1)) + b * Math.sin(angle(i, k + 1)), dc);
  });
  return samples.map((_, i) => coords.map((f) => f(i)));
}
// Fill a binary even-odd mask at pixel centres. Tilt around the midrib and test two subpixel phases.
function raster(points, size, tilt, phase) {
  const ratio = Math.cos((tilt * Math.PI) / 180);
  const pts = points.map(([x, y]) => [size * (0.5 + 0.56 * ratio * x) + phase, size * (0.68 + 0.56 * y) + phase]);
  assert(pts.flat().every((v) => v >= 0 && v < size));
  const pixels = new Uint8Array(size * size);
  for (let row = 0; row < size; row++) {
    const y = row + 0.5;
    const xs = [];
    pts.forEach(([x1, y1], i) => {
      const [x2, y2] = pts[(i + 1) % pts.length];
      if (y1 > y !== y2 > y) xs.push(x1 + ((x2 - x1) * (y - y1)) / (y2 - y1));
    });
    xs.sort((a, b) => a - b);
    for (let n = 0; n < xs.length; n += 2) pixels.fill(1, row * size + Math.ceil(xs[n] - 0.5), row * size + Math.ceil(xs[n + 1] - 0.5));
  }
  return pixels;
}
function iou(a, b) {
  let both = 0,
    either = 0;
  for (let i = 0; i < a.length; i++) {
    both += a[i] & b[i];
    either += a[i] | b[i];
  }
  assert(either > 0);
  return both / either;
}
const csv = ["outline,float32_bytes,canvas,tilt_degrees,phase_px,intersection_over_union"];
const panel = [0, 1, 4, 8, 16, 32].map((k, i) => {
  const points = k ? fit(k) : outline;
  const bytes = k ? (k * 2 + 1) * 8 : 14 * 8;
  const label = k ? "K = " + k : "Original";
  let worst = 1;
  for (const size of [32, 128, 256])
    for (const tilt of [0, 37, 71])
      for (const phase of [0, 0.5]) {
        const score = iou(raster(outline, size, tilt, phase), raster(points, size, tilt, phase));
        if (size === 256) worst = Math.min(worst, score);
        csv.push([k || "original", bytes, size, tilt, phase, score.toFixed(6)].join(","));
      }
  console.log(label, bytes, worst.toFixed(4));
  const path = (pts) => pts.map(([x, y], j) => (j ? "L" : "M") + (95 + 84 * x).toFixed(2) + " " + (132 + 84 * y).toFixed(2)).join("") + "Z";
  return `<g transform="translate(${i * 190 + 10} 66)">
 <text x="95" y="18" font-size="17" font-weight="600">${label}</text>
 <path d="${path(points)}" fill="#307567" fill-rule="evenodd"/>
 <path d="${path(outline)}" fill="none" stroke="#d25620" stroke-width="1.8"/>
 <text x="95" y="197" font-size="16">${bytes} B</text>
 <text x="95" y="221" font-size="14">${(worst * 100).toFixed(1)}% overlap</text>
 </g>`;
});
writeFileSync(join(dir, "leaf.csv"), csv.join("\n") + "\n");
writeFileSync(
  join(dir, "leaf.svg"),
  `<svg xmlns="http://www.w3.org/2000/svg" width="1160" height="317" viewBox="0 0 1160 317">
<title>Fourier reconstructions of the tea garden maple. Worst silhouette overlap at 256 pixels.</title>
<rect width="100%" height="100%" rx="12" fill="#faf8f1"/>
<g font-family="Arial,sans-serif" text-anchor="middle" fill="#233936">
<text x="580" y="33" font-size="22" font-weight="600">How many harmonics keep all seven tips?</text>
<text x="580" y="55" font-size="14">Orange traces the original. Green shows the fit. Each score is the lowest intersection over union across six projections at 256 × 256.</text>
${panel.join("\n")}
</g></svg>\n`
);
