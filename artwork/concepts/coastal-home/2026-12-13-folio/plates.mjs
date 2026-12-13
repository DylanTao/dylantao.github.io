// Two measured drawings, a study of the wind solver and two explanatory plates.
// From the repo root: node artwork/concepts/coastal-home/2026-12-13-folio/plates.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { decodeDrawing, drawingBytes } from "../../../../assets/js/home-scene/loading-sketch-core.mjs";
import { sampleWind } from "../../../../assets/js/home-scene/wind-field.mjs";

const home = new URL("../../../../assets/models/home/", import.meta.url);
const file = (path) => JSON.parse(readFileSync(new URL(path, home)));
const index = file("loading-sketch.json");
const ink = "#23413f",
  copper = "#b65532";
const round = (x) => Number(x.toFixed(1));
function plate(key, w, h, description, marks) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
<title>${description}</title>
<g fill="none" stroke="${ink}" stroke-linecap="round" stroke-linejoin="round">${marks}</g></svg>\n`;
  if (/NaN|Infinity/.test(svg)) throw new Error(key);
  const path = new URL("../../../../assets/img/coastal-book/" + key + ".svg", import.meta.url);
  if (process.argv.includes("--check")) {
    if (readFileSync(path, "utf8").replaceAll("\r\n", "\n") !== svg) throw new Error(key);
  } else writeFileSync(path, svg);
  console.log(key, svg.length);
}
for (const key of ["entrance", "sleep", "lounge"]) {
  const task = index.views[key];
  const scene = decodeDrawing(await drawingBytes(task.file ? file(task.file) : task), index.grid, index.range);
  const byWeight = new Map();
  for (const { points, weight } of scene.strokes) {
    const pair = [];
    for (let i = 0; i < points.length; i += 2) pair.push(round(800 + 500 * points[i]) + "," + round(500 + 500 * points[i + 1]));
    byWeight.set(weight, (byWeight.get(weight) || "") + "M" + pair.join(" "));
  }
  plate(
    key,
    1600,
    1000,
    key + " · outlines from the loading drawing",
    [...byWeight].map(([weight, d]) => `<path stroke-width="${round(0.8 + 0.32 * weight)}" d="${d}"/>`).join("\n")
  );
}
const series = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const label = (x, y, s, color = ink) =>
  `<text x="${x}" y="${y}" fill="${color}" stroke="none" font-family="Arial,sans-serif" letter-spacing="1.9" font-size="19">${s}</text>`;
const grid = (w, h) => series(w / 80 + 1, (i) => `<path d="M${80 * i} 0V${h}"/>`) + series(h / 80 + 1, (i) => `<path d="M0 ${80 * i}H${w}"/>`);
// Advect a horizontal row of air samples using all three components. Project X and Z onto the sheet.
let paths = "";
for (let i = 0; i < 52; i++) {
  const p = [-2.25, 1.5, (i - 25.5) / 10];
  let d = "";
  for (let step = 0; step <= 120; step++) {
    const x = round(40 + (p[0] + 2.25) * 160),
      y = round(640 + p[2] * 160);
    d += (step ? "L" : "M") + x + " " + y;
    const v = sampleWind(p, step / 6);
    for (let j = 0; j < 3; j++) p[j] += v[j] / 6;
  }
  paths += `<path stroke="${i % 7 === 0 ? copper : ink}" stroke-width="${i % 7 === 0 ? 2.6 : 1.25}" d="${d}"/>`;
}
plate(
  "drift",
  960,
  1120,
  "Twenty seconds of indoor air, seen from above",
  `
<g stroke-opacity=".13">${grid(960, 1120)}</g>
${paths}
<path d="M40 1050v10h160v-10" stroke-width="2"/>
${label(40, 1040, "1 m")}${label(712, 1060, "0 — 20 s", copper)}
`
);
// A teaching example of three sinusoidal waves. No ocean measurement is implied.
const wave = (x, i) => [52, 21, 7][i] * Math.sin(2 * Math.PI * [2, 6, 22][i] * x + 0.6 * i);
const line = (y, k) =>
  "M" + series(721, (i) => `${i * 1.5 + 60} ${round(y + (k === 3 ? wave(i / 720, 0) + wave(i / 720, 1) + wave(i / 720, 2) : wave(i / 720, k)))} `);
plate(
  "waves",
  1200,
  970,
  "Long waves, short waves and their sum",
  `
<g stroke-opacity=".17">${series(13, (i) => `<path d="M${60 + 90 * i} 36V928"/>`)}</g>
${["01    SWELL", "02    CHOP", "03    RIPPLE", "04    SUM"]
  .map((s, i) => {
    const y = [178, 397, 586, 837][i];
    return (
      label(60, y - 106, s, i === 3 ? copper : ink) +
      `<path stroke-opacity=".25" d="M60 ${y}h1080"/><path stroke="${i === 3 ? copper : ink}" stroke-width="${i === 3 ? 4 : 2}" d="${line(y, i)}"/>`
    );
  })
  .join("")}`
);
// Section of the 14-bay paper shade, using the radii and arc from tea-lantern.mjs.
const arc = Math.acos(0.29),
  r = 348,
  ry = 320;
const ring = (i) => {
  const a = (i / 7 - 1) * arc;
  return [round(r * Math.cos(a)), round(551 + ry * Math.sin(a))];
};
const hoops = series(15, (i) => {
  const [x, y] = ring(i);
  return `<path stroke-width="${i === 0 || i === 14 ? 7 : 2}" d="M${500 - x} ${y}H${500 + x}"/>`;
});
plate(
  "paper",
  1000,
  1030,
  "Section of the paper shade and its two paths for light",
  `
<defs>
 <radialGradient id="soft"><stop stop-color="#ffc163" stop-opacity=".94"/><stop offset="1" stop-color="#ffbe58" stop-opacity="0"/></radialGradient>
 <linearGradient id="cone" x2="0" y2="1"><stop stop-color="#f6aa3d" stop-opacity="0"/><stop offset="1" stop-color="#efa454" stop-opacity=".88"/></linearGradient>
</defs>
<ellipse cx="500" cy="550" rx="494" ry="432" fill="url(#soft)" stroke="none"/>
<path d="M399 245L322 8H678L601 245Z" fill="url(#cone)" stroke="none"/>
<path d="M399 245A348 320 0 0 0 399 857H601A348 320 0 0 0 601 245Z" fill="#fff8e4" fill-opacity=".33" stroke-width="3"/>
${hoops}
<path d="M398 859v27h204v-27M239 888h522" stroke-width="3"/>
<circle cx="500" cy="551" r="47" fill="#fffcde" stroke="#e49d43" stroke-width="2"/>
<g stroke="${copper}" stroke-width="2" stroke-dasharray="6 8">
<path d="M399 245 500 551 601 245M152 551H848"/>
</g>
<path d="M400 235 282 96H70M848 552l75-118h45" stroke-width="1.6"/>
${label(70, 78, "OPEN COLLAR")}${label(879, 415, "PAPER")}
<path d="M152 919v40m696-40v40M152 940h696"/>
${label(309, 986, "348 mm    /    NOMINAL DIAMETER")}
`
);
