import fs from "node:fs";
import { createCoastalSurf } from "../../../../assets/js/home-scene/coastal-surf.mjs";
import { createOceanHeightSampler, oceanWindState } from "../../../../assets/js/home-scene/ocean-spectrum.mjs";
import { SEA_LEVEL, SEA_PLANE } from "../../../../assets/js/home-scene/sea-optics.mjs";

const { beach, terrain } = JSON.parse(fs.readFileSync("assets/models/home/manifest.json"));
const swell = createOceanHeightSampler(1.1);
const wind = oceanWindState(1.3, 0.1);
const surf = createCoastalSurf({
  beach,
  pools: terrain.tidePools,
  seaLevel: SEA_LEVEL,
  incoming: (x, z, t) => swell(x - SEA_PLANE.center[0], z - SEA_PLANE.center[1], t, wind),
});
const offset = (18 * surf.cells + 46) * 4;
surf.rebuild();
const samples = [];
for (let i = 0; i <= 600; i++) {
  if (i && !surf.advance(i / 30)) continue;
  if (i >= 120) samples.push([surf.seconds, ...surf.atlas.slice(offset + 1, offset + 4)]);
}

const x = (seconds) => +(184 + 41.5 * (seconds - 4)).toFixed(2);
const ticks = [4, 8, 12, 16, 20];
const panels = [
  ["Water depth", 0.2, "20 cm", "#116778"],
  ["Foam", 1, "1", "#436aa0"],
  ["Wet sand", 1, "1", "#aa5928"],
].map(([name, max, label, colour], i) => {
  const base = 151 + i * 114;
  const y = (v) => +(base - (v / max) * 81).toFixed(2);
  const trace = samples.map((p, j) => (j ? "L" : "M") + x(p[0]) + " " + y(p[i + 1])).join(" ");
  return `<text x="24" y="${base - 36}" font-weight="600" fill="${colour}">${name}</text>
  <g text-anchor="end" font-size="14"><text x="174" y="${base - 76}">${label}</text><text x="174" y="${base + 4}">0</text></g>
  <path d="M184 ${base}h664" stroke="#bbc5bf"/>
  <path d="${trace} L${x(samples.at(-1)[0])} ${base} H184Z" fill="${colour}" opacity=".10"/>
  <path d="${trace}" fill="none" stroke="${colour}" stroke-width="2.5" stroke-linejoin="round"/>`;
});
fs.writeFileSync(
  new URL("wave.svg", import.meta.url),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 896 432" width="896" height="432" role="img" aria-labelledby="title desc">
<title id="title">A wave reaches the sand</title>
<desc id="desc">The depth rises and falls. A trace of foam and moisture remains on the beach after the water recedes. All three curves follow the same patch of sand over sixteen seconds.</desc>
<rect width="100%" height="100%" fill="#fbf8ef"/>
<g font-family="Arial,sans-serif" fill="#344747" font-size="16">
<text x="24" y="37" font-family="Georgia,serif" font-size="25">A wave reaches the sand</text>
<text x="848" y="36" text-anchor="end" font-size="15">0.75 m inland from the shoreline</text>
${ticks.map((t) => `<path d="M${x(t)} 66V380" stroke="#dddcd4"/><text x="${x(t)}" y="407" text-anchor="middle">${t} s</text>`).join("\n")}
${panels.join("\n")}
</g></svg>
`
);
