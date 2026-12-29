// Can one moving diffuser stop the direct beams without shading a winter shelf?
// Run from the site root. The original shaft and the two desk props are fixed.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const source = (name) => import(pathToFileURL(resolve(name)).href);
const { Vector3, Euler } = await source("assets/js/three.module.min.js");
const { coastalDaylight } = await source("assets/js/home-scene/daylight.mjs");
const { rooms } = JSON.parse(readFileSync("assets/models/home/manifest.json"));
const desk = rooms.find((r) => r.id === "study").desk;
const controller = readFileSync("assets/js/home-scene/controller.mjs", "utf8");
assert(controller.includes("new THREE.BoxGeometry(0.29, 0.4, 0.009)"));
assert(controller.includes("index * 0.11 - 0.1 + (desk.paperYaw || 0)"));
const top = 5.65,
  W = 0.72,
  D = 1.12,
  X = -10.4,
  Z = 5.5;
const rad = Math.PI / 180;
// A straight-sided mirrored shaft preserves the absolute slopes along
// both axes, regardless of the number of bounces. Enclose each rotated
// page in a box. Use both possible signs to err on the side of shade.
const pages = desk.papers.map((p, index) => {
  const q = new Euler(-Math.PI / 2, 0, index * 0.11 - 0.1 + (desk.paperYaw || 0));
  const corners = [];
  for (const a of [-0.145, 0.145])
    for (const b of [-0.2, 0.2]) {
      const c = new Vector3(a, b, 0.0045).applyEuler(q).add(new Vector3(...p));
      corners.push(c);
    }
  const height = top - corners[0].y;
  const extent = (axis, center, width) => {
    const values = corners.map((v) => v[axis] - center);
    const low = Math.min(...values) - width / 2,
      high = Math.max(...values) + width / 2;
    return [Math.max(0, low, -high) / height, Math.max(Math.abs(low), Math.abs(high)) / height];
  };
  const [x0, x1] = extent("x", X, W),
    [z0, z1] = extent("z", Z, D);
  return { x0, x1, z0, z1, alt: Math.atan2(1, Math.hypot(x1, z1)) / rad };
});
assert.equal(pages.length, 2);
const bound = Math.min(...pages.map((p) => p.alt));
// A deliberate margin for a source up to 0.4 degrees from the centre.
// A unit direction's components change by no more than its chord length.
const margin = 0.4,
  eps = 2 * Math.sin((margin * rad) / 2);
const threshold = Math.floor(bound - margin);
function needsPanel({ direction: [x, y, z] }, slack) {
  if (y <= 0) return false;
  const meets = (v, min, max) => Math.abs(v) + slack >= min * (y - slack) && Math.abs(v) - slack <= max * (y + slack);
  return pages.some((p) => meets(x, p.x0, p.x1) && meets(z, p.z0, p.z1));
}
console.error("Corner bounds", pages, "single threshold", threshold);
const months = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, daylight: 0, fixed: 0, aimed: 0, days: 0, peak: 0 }));
for (let n = 1; n <= 365; n++) {
  const key = new Date(Date.UTC(2026, 0, n)).toISOString().slice(0, 10);
  const m = months[Number(key.slice(5, 7)) - 1];
  let count = 0;
  // The sun must be near noon to reach either page. Include all daylight
  // hours for the fraction of sky admission retained under the two rules.
  for (let t = 240; t <= 1260; t++) {
    const sun = coastalDaylight(key, t);
    if (sun.altitude <= 0) continue;
    m.daylight++;
    const shade = sun.altitude >= threshold;
    if (shade) m.fixed++;
    const directional = needsPanel(sun, eps);
    if (directional) count++;
    if (needsPanel(sun, 0)) assert(shade && directional);
    if (key === "2026-06-21" && t >= 720 && t <= 795) assert(shade);
  }
  if (count) m.days++;
  m.aimed += count;
  m.peak = Math.max(m.peak, count);
}
assert.equal(months[11].fixed + months[11].aimed, 0);
assert(months[5].aimed > 0);
const paper = readFileSync(new URL("desk.csv", import.meta.url), "utf8")
  .trim()
  .split(/\r?\n/)
  .slice(1, 3)
  .map((line) => {
    const v = line.split(",");
    return Number(v[7]) / Number(v[6]);
  });
console.log("month,daylight_minutes,altitude_rule_minutes,directional_minutes,directional_days,max_directional_minutes_per_day");
for (const m of months) console.log(Object.values(m).join(","));
const total = (key) => months.reduce((s, m) => s + m[key], 0);
for (const rule of ["fixed", "aimed"]) {
  const portion = total(rule) / total("daylight");
  console.error(
    rule,
    total(rule),
    "of",
    total("daylight"),
    "mean retained under a constant sky",
    paper.map((r) => 1 - portion * (1 - r))
  );
}
