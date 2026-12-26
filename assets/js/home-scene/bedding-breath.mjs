import * as THREE from "../three.module.min.js";
import { createDuvetSolver } from "./duvet-solver.mjs?v=chalk-air-20261225";

// The duvet breathes with the sleeper (Sirui, 2026-10-15: "the soft materials like blanket when
// sleep can be better physically simulated"). The draped cover is fitted to each figure lying in
// bed (bin/coastal_bedding.py); here its own vertices rise and fall around the chest: a soft
// Gaussian swell of a few millimetres along each vertex normal, at a resting rate of about 14
// breaths a minute, inhaling over 40 % of the breath and letting it go over the rest (a resting
// adult's inspiration-to-expiration ratio is about 1:1.5). Only the visible sleeper's cover moves;
// the made bed stays static light. The displacement is far below the cover's thickness, so the
// cover never dips into the body or the mattress it was draped over.

export const BREATHS_PER_MINUTE = 14;
export const INHALE = 0.4;
export const SWELL = 0.007; // metres at the chest
export const REACH = 0.3; // Gaussian radius, metres

const smooth = (t) => {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
};

// 0 (breathed out) to 1 (breathed in) at time t in seconds.
export function breathAt(seconds, rate = BREATHS_PER_MINUTE) {
  const period = 60 / rate;
  const u = (((seconds % period) + period) % period) / period;
  return u < INHALE ? smooth(u / INHALE) : 1 - smooth((u - INHALE) / (1 - INHALE));
}

// A breathing cover over one mesh: update() with the chest in the mesh's local space.
export function createBreathingCover(mesh) {
  const position = mesh.geometry.getAttribute("position");
  const normal = mesh.geometry.getAttribute("normal");
  if (!position || !normal) return null;
  const rest = position.array.slice();
  const normals = normal.array.slice();
  // Room for the swell in the bounds, so culling never clips it.
  mesh.geometry.computeBoundingSphere();
  if (mesh.geometry.boundingSphere) mesh.geometry.boundingSphere.radius += SWELL * 2;
  // The local frame may be scaled; express the swell and reach in local units.
  const scale = new THREE.Vector3();
  mesh.updateWorldMatrix(true, false);
  mesh.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), scale);
  const unit = 1 / Math.max(1e-6, (scale.x + scale.y + scale.z) / 3);
  let last = -1;
  return {
    mesh,
    update(chest, breath) {
      const amount = Math.round(breath * 1000) / 1000;
      if (amount === last) return false;
      last = amount;
      const swell = SWELL * unit * amount,
        reach2 = (REACH * unit) ** 2;
      const a = position.array;
      for (let i = 0; i < a.length; i += 3) {
        const dx = rest[i] - chest.x,
          dy = rest[i + 1] - chest.y,
          dz = rest[i + 2] - chest.z;
        const w = swell * Math.exp(-(dx * dx + dy * dy + dz * dz) / reach2);
        a[i] = rest[i] + normals[i] * w;
        a[i + 1] = rest[i + 1] + normals[i + 1] * w;
        a[i + 2] = rest[i + 2] + normals[i + 2] * w;
      }
      position.needsUpdate = true;
      return true;
    },
    reset() {
      if (last === 0) return;
      position.array.set(rest);
      position.needsUpdate = true;
      last = 0;
    },
  };
}

function packedXYZ(attribute) {
  return attribute?.isBufferAttribute && attribute.itemSize === 3 && !attribute.normalized && attribute.array instanceof Float32Array;
}

// The fitted covers share vertices across triangles. Keep Three's face order,
// area weighting and Float32 accumulation. Read the packed arrays directly in the hot loop.
export function updateDuvetNormals(geometry) {
  const { position, normal } = geometry.attributes;
  const index = geometry.index;
  if (
    !packedXYZ(position) ||
    !packedXYZ(normal) ||
    normal.count !== position.count ||
    !index?.isBufferAttribute ||
    index.itemSize !== 1 ||
    index.normalized ||
    index.count % 3 ||
    !(index.array instanceof Uint16Array || index.array instanceof Uint32Array)
  )
    return geometry.computeVertexNormals();

  const p = position.array,
    n = normal.array,
    indices = index.array;
  n.fill(0);
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3,
      b = indices[i + 1] * 3,
      c = indices[i + 2] * 3;
    const cx = p[c] - p[b],
      cy = p[c + 1] - p[b + 1],
      cz = p[c + 2] - p[b + 2];
    const ax = p[a] - p[b],
      ay = p[a + 1] - p[b + 1],
      az = p[a + 2] - p[b + 2];
    const x = cy * az - cz * ay,
      y = cz * ax - cx * az,
      z = cx * ay - cy * ax;
    n[a] += x;
    n[a + 1] += y;
    n[a + 2] += z;
    n[b] += x;
    n[b + 1] += y;
    n[b + 2] += z;
    n[c] += x;
    n[c + 1] += y;
    n[c + 2] += z;
  }
  for (let i = 0; i < n.length; i += 3) {
    const x = n[i],
      y = n[i + 1],
      z = n[i + 2];
    const inverseLength = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    n[i] = x * inverseLength;
    n[i + 1] = y * inverseLength;
    n[i + 2] = z * inverseLength;
  }
  normal.needsUpdate = true;
}

// Real dynamic cloth is the normal path. The original analytic breath remains a complete fallback
// for malformed/no-topology assets, while reduced motion still restores the exact authored drape.
export function createDynamicCover(mesh) {
  const position = mesh.geometry.getAttribute("position"),
    normal = mesh.geometry.getAttribute("normal");
  if (!position || !normal) return createBreathingCover(mesh);
  try {
    const rest = position.array.slice();
    const triangles = mesh.geometry.index?.array || Uint32Array.from({ length: position.count }, (_, i) => i);
    mesh.updateWorldMatrix(true, false);
    const scale = new THREE.Vector3();
    mesh.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), scale);
    const unit = 1 / Math.max(1e-6, (Math.abs(scale.x) + Math.abs(scale.y) + Math.abs(scale.z)) / 3);
    const up = new THREE.Vector3(0, 1, 0).transformDirection(mesh.matrixWorld.clone().invert()).toArray();
    const solver = createDuvetSolver(rest, triangles, normal.array, { unit, up });
    mesh.geometry.computeBoundingSphere();
    mesh.geometry.boundingSphere.radius += 0.03 * unit;
    const evidence = { model: "xpbd-contact-envelope", ...solver.counts, steps: 0, updateMs: 0, maxUpdateMs: 0 };
    mesh.userData.duvetPhysics = evidence;
    let active = false;
    return {
      mesh,
      solver,
      update(chest, breath, delta = 1 / 60) {
        const start = performance.now();
        if (!solver.advance(delta, chest, breath)) return false;
        solver.write(position.array);
        position.needsUpdate = true;
        updateDuvetNormals(mesh.geometry);
        active = true;
        evidence.steps = solver.steps;
        evidence.updateMs = performance.now() - start;
        evidence.maxUpdateMs = Math.max(evidence.maxUpdateMs, evidence.updateMs);
        return true;
      },
      reset() {
        if (!active) return;
        solver.reset();
        position.array.set(rest);
        position.needsUpdate = true;
        updateDuvetNormals(mesh.geometry);
        active = false;
      },
    };
  } catch {
    return createBreathingCover(mesh);
  }
}
