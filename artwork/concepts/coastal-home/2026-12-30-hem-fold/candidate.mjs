// Fit the alternate hem in memory. Leave the live rig alone.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const path = new URL("../../../../assets/js/home-scene/lift-rig.mjs", import.meta.url);
const src = readFileSync(path, "utf8").replaceAll("\r", "");
const start = src.indexOf("    p.setXYZ(i, x * sx, y, z * sz);");
const end = src.indexOf("    n.setXYZ(i, direction.x, direction.y, direction.z);", start);
assert(start > 0 && end > start);
const fold = `    // Let the seated hem rise over the thighs. Fade into the side seams
    // and leave the back anchored to the waistband.
    const lift = avatarId === "lizard" ? 0.017 : 0.009;
    const h = clamp((1.018 - y) / 0.128);
    const front = clamp((z * sz + 0.06) / 0.11);
    p.setXYZ(i, x * sx, y + lift * smooth(h) * smooth(front), z * sz);
    // Inverse transpose of the taper, then the vertical fold.
    const slope = (-6 * u * (1 - u)) / 0.111;
    const nx = n.getX(i) / sx,
      nz = n.getZ(i) / sz;
    const dy = (-6 * h * (1 - h) * lift * smooth(front)) / 0.128;
    const dz = (6 * front * (1 - front) * lift * smooth(h)) / 0.11;
    const ny = (n.getY(i) - slope * (x * width * nx + z * depth * nz)) / (1 + dy);
    direction.set(nx, ny, nz - dz * ny).normalize();
`;
const js = (src.slice(0, start) + fold + src.slice(end)).replace("../three.module.min.js", new URL("../three.module.min.js", path).href);
export const { createLiftRig, fitLizardCuffs } = await import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));
