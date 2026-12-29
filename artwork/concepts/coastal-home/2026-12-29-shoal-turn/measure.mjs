// Run from the repository root. Compare the same delivered meshes at 60 Hz.
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import * as THREE from "../../../../assets/js/three.module.min.js";
import { SEA_LEVEL } from "../../../../assets/js/home-scene/sea-optics.mjs";

const folder = "assets/js/home-scene/";
const base = pathToFileURL(folder + "pacific-underwater.mjs");
const fish = "undersea/fish-path.mjs";
const before = execFileSync("git", ["show", "f7cafaa65:" + folder + fish], { encoding: "utf8" });
const after = readFileSync(new URL(fish, base), "utf8");
const reef = readFileSync(base, "utf8");
function moduleURL(source, url) {
  const resolved = source.replace(/from "([.][^"]+)"/g, (_, specifier) => 'from "' + new URL(specifier, url) + '"');
  return "data:text/javascript;base64," + Buffer.from(resolved).toString("base64");
}

console.log("variant,detail,peak_degrees,fish_index,frame_end_s,min_horizontal_mps,peak_pass_cm");
for (const [variant, path] of [
  ["previous", before],
  ["wider", before],
  ["slower", after],
]) {
  const source = reef
    .replace(/\.\/undersea\/fish-path\.mjs[^"]*/, moduleURL(path, new URL(fish, base)))
    .replace("mix(0.45, 1.32", variant === "wider" ? "mix(orange ? 0.45 : 0.9, 1.32" : "mix(0.45, 1.32");
  const { createPacificUnderwater } = await import(moduleURL(source, base));
  for (const compact of [false, true]) {
    const root = new THREE.Group();
    const bedAt = () => ({ height: -17, rock: 0, reach: 10 });
    const habitat = createPacificUnderwater(root, { compact, bedAt, excluded: () => false });
    const frame = (seconds, eye) => habitat.view({ submerged: true, depth: 4.3, floor: -17, surface: SEA_LEVEL }, { seconds, eye });
    frame(0);
    const mesh = root.children[0].children.find((m) => m.isInstancedMesh && m.count === habitat.evidence().silverFish);
    const point = (i) => new THREE.Vector3().fromArray(mesh.instanceMatrix.array, 16 * i + 12);
    const nose = (i) => new THREE.Vector3().fromArray(mesh.instanceMatrix.array, 16 * i).normalize();
    const oldNose = Array.from({ length: mesh.count }, (_, i) => nose(i));
    const oldPoint = Array.from({ length: mesh.count }, (_, i) => point(i));
    let peak = 0,
      index,
      time,
      min = Infinity,
      pass = 0;
    for (let n = 1; n <= 7200; n++) {
      frame(n / 60);
      for (let i = 0; i < mesh.count; i++) {
        const p = point(i),
          d = nose(i),
          q = oldPoint[i];
        const angle = THREE.MathUtils.radToDeg(d.angleTo(oldNose[i]));
        if (angle > peak) {
          peak = angle;
          index = i;
          time = n / 60;
        }
        min = Math.min(min, 60 * Math.hypot(p.x - q.x, p.z - q.z));
        oldNose[i] = d;
        oldPoint[i] = p;
      }
    }
    for (let i = 0; i < mesh.count; i++) {
      frame(3.6);
      const eye = point(i);
      let last;
      for (let n = -360; n <= 490; n++) {
        frame(3.6 + n / 60, eye);
        const p = point(i);
        if (last) pass = Math.max(pass, last.distanceTo(p) * 100);
        last = p;
      }
    }
    console.log([variant, compact ? "compact" : "full", peak.toFixed(3), index, time.toFixed(4), min.toFixed(5), pass.toFixed(3)].join(","));
    habitat.dispose();
  }
}
