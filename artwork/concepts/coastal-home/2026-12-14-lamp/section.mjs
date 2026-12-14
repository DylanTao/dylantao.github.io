// Study the delivered reading shade without changing the GLB. Run beside this SVG with Node.
import assert from "node:assert/strict";
import { writeFileSync, readFileSync } from "node:fs";
import { nativeGeometry } from "../../../../test/helpers/coastal-native-geometry.mjs";
import * as THREE from "../../../../assets/js/three.module.min.js";

const base = new URL("../../../../assets/models/home/", import.meta.url);
const manifest = JSON.parse(readFileSync(new URL("manifest.json", base), "utf8"));
const lamp = manifest.installationLines.find((line) => line.id === "private-living-reading-lantern");
const scene = await nativeGeometry("room-library-upper.glb", base);
scene.updateMatrixWorld(true);
let shade;
scene.traverse((m) => {
  if (m.material?.name === "private living washi diffuser") shade = m;
});
const geometry = shade.geometry.clone().applyMatrix4(shade.matrixWorld);
const p = geometry.attributes.position,
  index = geometry.index;
const [cx, , cz] = lamp.a;
const mm = (m) => Math.round(m * 1000);
const y = Array.from({ length: p.count }, (_, i) => mm(p.getY(i)));
const bottom = Math.min(...y),
  top = Math.max(...y);
const rings = new Map();
for (let i = 0; i < p.count; i++) {
  const radius = mm(Math.hypot(p.getX(i) - cx, p.getZ(i) - cz));
  const h = y[i] - bottom;
  if (rings.has(h)) assert.equal(rings.get(h), radius);
  rings.set(h, radius);
}
const profile = [...rings.entries()].sort(([a], [b]) => a - b);
const keep = [];
let lower = 0,
  upper = 0;
for (let i = 0; i < index.count; i += 3) {
  const face = [0, 1, 2].map((n) => index.getX(i + n));
  if (face.every((k) => y[k] === bottom)) {
    lower++;
    continue;
  }
  if (face.every((k) => y[k] === top)) upper++;
  keep.push(...face);
}
const aperture = geometry.clone().setIndex(keep);
const ray = new THREE.Raycaster(new THREE.Vector3(...lamp.a), new THREE.Vector3(0, -1, 0));
const hits = (g) => ray.intersectObject(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))).length > 0;
assert.deepEqual([lower, upper, index.count / 3, keep.length / 3, hits(geometry), hits(aperture)], [14, 14, 220, 206, true, false]);
assert.equal(top - bottom, 320);
const radius = rings.get(0),
  width = 2 * Math.max(...rings.values());
const a = mm(lamp.a[1]) - bottom,
  b = mm(lamp.b[1]) - bottom;
console.log({ profile, lower, upper, width, a, b, blocked: hits(geometry), trialBlocked: hits(aperture) });

function plate(cx, open) {
  const side = (sign) => profile.map(([h, r]) => `${sign * r},${320 - h}`).join(" ");
  const reach = (radius * (a + 58)) / a;
  const cap = open
    ? `<path d="M0 ${320 - a} L${-reach} 378 H${reach}Z" fill="url(#beam)"/>
   <path d="M${-reach} 378 L0 ${320 - a} ${reach} 378" stroke="#c26630" stroke-width="1.2" stroke-dasharray="3 4" fill="none"/>`
    : `<path d="M${-radius} 320H${radius}" stroke="#bd4e22" stroke-width="6"/>`;
  return `<g transform="translate(${cx} 166)">
   <text y="-48" class="key">${open ? "02    /    SECTION STUDY" : "01    /    EXPORTED SHADE"}</text>
   <path d="M0 -27V0" stroke="#393932" stroke-width="4"/>
   <path d="M${-rings.get(320)} 0H${rings.get(320)}" stroke="#34382f" stroke-width="3"/>
   <path d="M0 5V372" stroke="#afa898" stroke-dasharray="4 6"/>
   <path d="M${side(1)} L${profile
     .slice()
     .reverse()
     .map(([h, r]) => `${-r},${320 - h}`)
     .join(" ")}Z" fill="url(#glow)"/>
   ${cap}
   <g stroke="#34382f" stroke-width="3" stroke-linejoin="round" fill="none">
    <polyline points="${side(-1)}"/><polyline points="${side(1)}"/>
   </g>
   <path d="M0 ${320 - b}V${320 - a}" stroke="#ce6e27" stroke-linecap="round" stroke-width="6"/>
   <path d="M-61 161H-8" stroke="#a9542b"/>
   <text x="-91" y="165" text-anchor="end" class="small">source</text>
   <g fill="#a9542b">${[80, 160, 235].flatMap((h) => [-1, 1].map((s) => `<circle cx="${s * (rings.get(h) + 2)}" cy="${320 - h}" r="3.8"/>`)).join("")}</g>
   <path d="M${radius} 320l31 26h84" stroke="#aa552d" fill="none"/>
   <text x="100" y="338" class="small">${open ? "50 mm clear" : "14 triangles"}</text>
   <text y="413" class="caption">${open ? "Lower cap removed" : "Both ends closed"}</text>
   <text y="438" class="small">${open ? "206 triangles   /   axis open" : "220 triangles   /   axis blocked"}</text>
 </g>`;
}
writeFileSync(
  new URL("section.svg", import.meta.url),
  `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="700" viewBox="0 0 1000 700" role="img" aria-labelledby="title desc">
<title id="title">Reading lamp in section</title>
<desc id="desc">The upper library shade has a solid paper cap at both ends. Removing fourteen triangles opens a fifty millimetre path below the light source.</desc>
<defs>
 <radialGradient id="glow"><stop stop-color="#ffdda2"/><stop offset="1" stop-color="#fff9ed"/></radialGradient>
 <linearGradient id="beam" x2="0" y2="1"><stop stop-color="#ffa340"/><stop offset="1" stop-color="#f8ad4d" stop-opacity="0"/></linearGradient>
 <style>text{font:16px Arial,sans-serif;fill:#363a32}g text{text-anchor:middle}.key{font:bold 12px Arial,sans-serif;fill:#984320;letter-spacing:2px}.caption{font:24px Georgia,serif}.small{font:14px Arial,sans-serif;fill:#655c4e}</style>
</defs>
<rect width="1000" height="700" fill="#f6f3eb"/>
<text x="52" y="64" style="font:36px Georgia,serif">Reading lamp in section</text>
<text class="key" x="948" y="60" text-anchor="end">UPPER LIBRARY     /     14 DEC 2026</text>
<path d="M52 84H948M500 112V608M52 632H948" stroke="#c9c2b3"/>
${plate(264, false)}${plate(736, true)}
<text x="52" y="669" class="small">Shade   ${width} × ${top - bottom} mm     /     Light source   ${b - a} mm     /     Dashed lines show clearance only.</text>
<path d="M848 664h100m-100 -6v12m50 -12v12m50 -12v12" fill="none" stroke="#363a32" stroke-width="2"/>
<text x="898" y="652" text-anchor="middle" class="small">100 mm</text>
</svg>\n`
);
