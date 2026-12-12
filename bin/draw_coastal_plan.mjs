// Regenerate the two plan cuts in the house portfolio from the same native triangles as the walk tests.
// node bin/draw_coastal_plan.mjs
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { nativeHouseGeometry } from "../test/helpers/coastal-native-geometry.mjs";
import { Vector3 } from "../assets/js/three.module.min.js";

const model = JSON.parse(readFileSync(new URL("../assets/models/home/manifest.json", import.meta.url)));
const folder = new URL("../assets/img/coastal-book/", import.meta.url);
mkdirSync(folder, { recursive: true });
// North is +X (right), east is +Z (down). Clip a 29 x 19 metre window around the cliff face.
const x = (v) => Math.round(600 + v * 40);
const y = (v) => Math.round(45 + v * 40);
const cuts = [1.1, 4.1].map((height) => ({ height, shell: new Set(), room: new Set() }));
const corners = [new Vector3(), new Vector3(), new Vector3()];
function cross(a, b, h) {
  const t = (h - a.y) / (b.y - a.y);
  return [x(a.x + (b.x - a.x) * t), y(a.z + (b.z - a.z) * t)];
}
function trace(mesh, group) {
  const pos = mesh.geometry.attributes.position;
  const index = mesh.geometry.index;
  const n = index?.count ?? pos.count;
  for (let i = 0; i < n; i += 3) {
    for (let j = 0; j < 3; j++) corners[j].fromBufferAttribute(pos, index ? index.getX(i + j) : i + j).applyMatrix4(mesh.matrixWorld);
    for (const cut of cuts) {
      const hits = [];
      for (let j = 0; j < 3; j++) {
        const a = corners[j],
          b = corners[(j + 1) % 3];
        if (a.y < cut.height !== b.y < cut.height) hits.push(cross(a, b, cut.height));
      }
      if (hits.length !== 2) continue;
      const [[a, b], [c, d]] = hits;
      if (Math.max(a, c) < 20 || Math.min(a, c) > 1180 || Math.max(b, d) < 35 || Math.min(b, d) > 795 || (a - c) ** 2 + (b - d) ** 2 < 2) continue;
      cut[group].add(a < c || (a === c && b < d) ? `M${a} ${b}L${c} ${d}` : `M${c} ${d}L${a} ${b}`);
    }
  }
}
for (const file of [model.shell, ...model.rooms.map((room) => room.file)]) {
  const root = await nativeHouseGeometry(file, model);
  root.updateMatrixWorld(true);
  root.traverse((node) => {
    if (node.isMesh && !node.userData.shadowOnly) trace(node, file === model.shell ? "shell" : "room");
  });
}
for (const [i, cut] of cuts.entries()) {
  if (!cut.shell.size || !cut.room.size) throw new Error("Empty house section");
  const name = i ? "upper" : "lower";
  // The room actors are authored in world space. Use their feet as the location
  // of the label, without reapplying the old animation offsets.
  const labels = i
    ? [
        ["sleep", "Sleep"],
        ["onsen", "Bath"],
        ["library-upper", "Books"],
        ["bath-bedroom", "Wash"],
      ]
    : [
        ["study", "Study"],
        ["gym", "Gym"],
        ["kitchen", "Kitchen"],
        ["lounge", "Living"],
        ["library", "Library"],
      ];
  const rooms = labels
    .map(([id, title]) => {
      const [north, , east] = model.rooms.find((room) => room.id === id).actor;
      return `<text x="${x(north)}" y="${y(east) + 8}">${title}</text>`;
    })
    .join("");
  const image = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 840" width="1200" height="840">
<title>${name} level of the coastal house at +${cut.height} metres</title>
<defs><pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse" y="5"><path d="M40 0H0V40" fill="none" stroke="#a9c0b9" stroke-width="0.85"/></pattern><clipPath id="bounds"><rect x="20" y="35" width="1160" height="760"/></clipPath></defs>
<g clip-path="url(#bounds)"><rect width="1200" height="840" fill="url(#grid)"/>
<g fill="none" stroke-linecap="round">
<path stroke="#1c4141" stroke-width="2.6" d="${[...cut.shell].join("")}"/>
<path stroke="#a74b28" stroke-width="1.65" d="${[...cut.room].join("")}"/>
</g><g font-family="Georgia,serif" text-anchor="middle" font-size="31" fill="#143633" stroke="#f7f4e9" stroke-width="9" stroke-linejoin="round" paint-order="stroke">${rooms}</g></g>
<g font-family="Arial,sans-serif" font-size="23" fill="#203e3a"><text x="20" y="23" letter-spacing="4">PACIFIC</text><text x="1012" y="23">N</text><path d="M1046 15H1173L1152 7" fill="none" stroke="#203e3a" stroke-width="2.6"/>
<path d="M20 820v-14h40v14h40v-14h40v14h40v-14h40v14z" fill="#203e3a"/><text x="235" y="824">5 m</text>
<text x="1178" y="826" text-anchor="end">+${cut.height.toFixed(2)} m</text></g></svg>\n`;
  writeFileSync(new URL(name + ".svg", folder), image);
  console.log(name, cut.shell.size, cut.room.size, image.length);
}
