// Run from the site root. Ideal clear rectangular wells, before trees, glass and ribs.
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const { coastalDaylight } = await import(pathToFileURL(resolve("assets/js/home-scene/daylight.mjs")).href);
// Fold a ray in a straight-sided well by counting boundaries in the unfolded grid.
// Phase average over uniformly distributed entry positions. Perfectly specular walls.
// There are floor(q) or ceil(q) bounces along this axis.
function axis(q, R) {
  const n = Math.floor(Math.abs(q)),
    f = Math.abs(q) - n;
  return R ** n * (1 - f + f * R);
}
function pass(x, z, R) {
  return axis(x / 0.8, R) * axis(z / 1.2, R);
}
function sky(depth, R, k) {
  let sum = 0;
  for (let i = 0; i < k; i++) {
    // For a uniform sky across a horizontal plane the incident power is
    // uniform over the unit disk. The four quadrants are equivalent.
    const s = (i + 0.5) / k,
      run = depth * Math.sqrt(s / (1 - s));
    for (let j = 0; j < k; j++) {
      const angle = (((j + 0.5) / k) * Math.PI) / 2;
      sum += pass(run * Math.cos(angle), run * Math.sin(angle), R);
    }
  }
  return (100 * sum) / (k * k);
}
const samples = [
  ["study", 10.68, 5.65, 12],
  ["bedroom", 9.46, 5.1, 9],
  ["gym", 8.1, 3.7, 16],
];
console.log(
  "room,date,hour,path_m,altitude_deg,north_m,east_m,direct_area_percent,best_minute,best_percent,direct_90_percent,sky_open_percent,sky_80_percent,sky_90_percent,sky_95_percent"
);
for (const [room, ridge, ceiling, hour] of samples) {
  const curve = [0, 0.8, 0.9, 0.95].map((r) => {
    const v = sky(ridge + 0.06 - ceiling, r, 512);
    const coarse = sky(ridge + 0.06 - ceiling, r, 256);
    if (Math.abs(coarse - v) > 0.02) throw Error("resolution");
    return +v.toFixed(2);
  });
  for (const date of ["2026-03-20", "2026-06-21", "2026-09-22", "2026-12-21"]) {
    const depth = ridge + 0.06 - ceiling;
    const trace = (minute) => {
      const {
        direction: [north, up, east],
        altitude,
      } = coastalDaylight(date, minute);
      if (up <= 0) return { altitude, area: 0 };
      const x = (depth * north) / up,
        z = (depth * east) / up;
      const area = 100 * Math.max(0, 1 - Math.abs(x) / 0.8) * Math.max(0, 1 - Math.abs(z) / 1.2);
      return { minute, altitude, x, z, area };
    };
    const { altitude, x, z, area } = trace(hour * 60);
    let best = { minute: "", area: 0 };
    for (let t = 300; t < 1230; t++) {
      const q = trace(t);
      if (q.area > best.area) best = q;
    }
    console.log(
      [
        room,
        date,
        hour,
        ...[depth, altitude, x, z, area].map((v) => v.toFixed(2)),
        best.minute,
        best.area.toFixed(2),
        (100 * pass(x, z, 0.9)).toFixed(2),
        ...curve,
      ].join(",")
    );
  }
}
