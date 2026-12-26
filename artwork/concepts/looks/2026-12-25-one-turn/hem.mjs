import { createCurtainCloth, facadeCurtainPanels } from "../../../../assets/js/home-scene/curtain-cloth.mjs";
import { createSteamDensity } from "../../../../assets/js/home-scene/steam-density.mjs";
import fs from "node:fs";
const result = [];
for (const weight of [1, 0.65]) {
  const wind = (x, y, z, t, out) => {
    out[0] = 0.12;
    out[1] = 0.04;
    out[2] = t > 0.7 && t < 1.7 ? 2.5 : 0;
    return out;
  };
  const panel = facadeCurtainPanels()[0];
  panel.openFraction = 0.3;
  const cloth = createCurtainCloth({ panels: [panel], wind });
  const clothData = [],
    positions = cloth.panels[0].positions;
  const rest = positions.slice();
  const steam = createSteamDensity({
    bounds: { min: [-1, 0, -1], max: [1, 2, 1] },
    grid: [16, 16, 16],
    center: [0, 0],
    wind: { mean: [0, 0, 0], rate: 1, gust: 0 },
  });
  let worst = 0;
  for (let frame = 1; frame <= 210; frame++) {
    const t = frame / 30;
    cloth.update(1 / 30, t, weight);
    steam.advance(1 / 30, { rise: weight, fieldTime: t });
    const e = cloth.evidence();
    worst = Math.max(worst, e.maxConstraintError);
    let z = 0;
    for (let k = positions.length - 1; k > positions.length - cloth.panels[0].columns * 3; k -= 3) z += Math.abs(positions[k] - rest[k]);
    clothData.push([t, z / cloth.panels[0].columns, e.kineticEnergy]);
  }
  const peak = Math.max(...clothData.map((row) => row[1])),
    at = clothData.find((row) => row[1] === peak)[0];
  const air = steam.evidence();
  console.log(
    weight,
    "peak",
    peak.toFixed(4),
    "at",
    at.toFixed(2),
    "worst",
    worst.toFixed(4),
    "gravity",
    cloth.island(0).gravity,
    "air",
    air.centroid[1].toFixed(4),
    "ticks",
    air.ticks,
    "steps",
    cloth.evidence().steps
  );
  result.push({ weight, peak, at, worst, clothData, air });
}

// Compare two real solver runs. The rejected treatment used full pressure.
const dir = process.argv[2] || ".jekyll-cache/visual-qa/one-turn";
fs.mkdirSync(dir, { recursive: true });
const a = result[0].clothData,
  b = result[1].clothData;
fs.writeFileSync(
  dir + "/hem.csv",
  ["seconds,ordinary_m,graphite_m", ...a.map(([t, y], i) => [t, y, b[i][1]].map((n) => n.toFixed(5)).join(","))].join("\n") + "\n"
);
const x = (t) => +(58 + 110 * t).toFixed(2),
  y = (v) => +(312 - 184 * v).toFixed(2);
const grid = [0, 0.3, 0.6, 0.9, 1.2]
  .map((v) => `<path d="M58 ${y(v)}H828" stroke="#d8d2c8"/><text text-anchor="end" x="47" y="${y(v) + 5}">${v.toFixed(1)}</text>`)
  .join("");
const times = Array.from({ length: 8 }, (_, i) => `<text x="${x(i)}" y="336" text-anchor="middle">${i}s</text>`).join("");
const lines = result
  .map(({ clothData, at, peak }, i) => {
    const ink = i ? "#4e467d" : "#a64920";
    const points = clothData.map(([t, v]) => x(t) + "," + y(v)).join(" ");
    return `<polyline points="${points}" fill="none" stroke="${ink}" stroke-linejoin="round" stroke-width="3" ${i ? "" : 'stroke-dasharray="7 4"'}/><circle cx="${x(at)}" cy="${y(peak)}" r="5" fill="${ink}"/>`;
  })
  .join("");
fs.writeFileSync(
  dir + "/hem.svg",
  `<svg xmlns="http://www.w3.org/2000/svg" width="864" height="362" viewBox="0 0 864 362" role="img" aria-labelledby="title detail">
<title id="title">How far the hem travels in a gust</title>
<desc id="detail">Graphite reaches 1.16 metres at 2.03 seconds, four simulation steps later than ordinary linen at nearly the same distance.</desc>
<rect width="864" height="362" fill="#fbf8f3"/>
<g font-family="Arial, sans-serif" fill="#332e2a" font-size="15">
<text font-family="Georgia, serif" font-size="24" x="24" y="37">A gust through the curtains</text>
<text x="24" y="62">Mean displacement of the hem, metres</text>
<path d="M429 39h42" stroke="#a64920" stroke-width="3" stroke-dasharray="7 4"/>
<text x="479" y="44">Ordinary · 1.90 s</text>
<path d="M644 39h42" stroke="#4e467d" stroke-width="3"/>
<text x="693" y="44">Graphite · 2.03 s</text>
<rect x="${x(0.7)}" width="110" y="80" height="232" fill="#efe6d8"/>
${grid}${times}
<text x="${x(1.2)}" y="114" text-anchor="middle" fill="#66523c">Gust</text>
${lines}</g></svg>\n`
);
