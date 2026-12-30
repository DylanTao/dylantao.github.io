const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));

export const DIVE = Object.freeze({
  eyeHeight: 1.6,
  minimumWater: 1,
  initialDepth: 0.58,
  minDepth: 0.42,
  maxDepth: 9,
  maxTuck: 1.22,
  bottomClearance: 0.035,
  opticalMargin: 0.22,
  bounds: Object.freeze({ minX: -23, maxX: 27, minZ: -69, maxZ: -11 }),
});

const mix = (a, b, t) => a + (b - a) * t;
// Match the captured cell centres. Avoid half-metre steps in the swimming floor and mesh.
export function continuousDiveBed(sample, x, z) {
  const sx = Math.floor(x * 2 - 0.5) * 0.5 + 0.25,
    sz = Math.floor(z * 2 - 0.5) * 0.5 + 0.25,
    u = (x - sx) * 2,
    v = (z - sz) * 2;
  const a = sample(sx, sz);
  if (!a) return null;
  const b = sample(sx + 0.5, sz),
    c = sample(sx, sz + 0.5),
    d = sample(sx + 0.5, sz + 0.5);
  if (!b || !c || !d) return null;
  const at = (key) => mix(mix(a[key], b[key], u), mix(c[key], d[key], u), v);
  return { height: at("height"), rock: at("rock"), reach: at("reach") };
}

export function diveWater(water) {
  return water?.id === "pacific" && Number.isFinite(water.floor) && Number.isFinite(water.y) && water.floor + 0.035 < water.y;
}

export function insideDiveArea(x, z, margin = 0) {
  const { minX, maxX, minZ, maxZ } = DIVE.bounds;
  return x >= minX - margin && x <= maxX + margin && z >= minZ - margin && z <= maxZ + margin;
}

export function canDive(water, foot, x, z) {
  return diveWater(water) && water.y - water.floor >= DIVE.minimumWater && foot < water.y - 0.12 && insideDiveArea(x, z);
}

export function diveDepth(depth, forward, pitch, dt, water) {
  // Holding a downward stroke against the bed must not store metres of
  // unreachable travel that the swimmer would have to undo on the way up.
  const limit = diveWater(water)
    ? clamp(water.y - water.floor - DIVE.bottomClearance - DIVE.eyeHeight + DIVE.maxTuck, DIVE.minDepth, DIVE.maxDepth)
    : DIVE.maxDepth;
  return clamp(Math.min(depth, limit) - 1.18 * forward * Math.sin(pitch) * dt, DIVE.minDepth, limit);
}

// In a shallow column the swimmer folds at the hip. The swept capsule stays
// upright for collisions. Never put the eye through a ledge to reach a target.
export function diveTuck(water, foot, intent, previous, dt) {
  const target =
    intent?.mode === "dive" && diveWater(water)
      ? clamp(DIVE.eyeHeight + intent.depth - (water.y - water.floor - DIVE.bottomClearance), 0, DIVE.maxTuck)
      : 0;
  const tuck = previous + (target - previous) * (1 - Math.exp(-3.4 * dt));
  // A receding wave can remove the column in one frame. Keep unfolding
  // at the same rate on dry sand instead of lifting the eye by up to 1.22 m.
  return diveWater(water) ? clamp(tuck, 0, Math.max(0, foot + DIVE.eyeHeight - water.floor - 0.28)) : tuck;
}

// Keep the visitor's normal capsule. The camera's intended depth is bounded by the
// first solid bed under the body, including the part beyond the native beach mesh.
export function diveAcceleration(water, foot, velocity, intent) {
  if (!intent || !diveWater(water) || foot >= water.y) return null;
  const feetBelowSurface = intent.mode === "surface" ? 1.02 : DIVE.eyeHeight + intent.depth;
  const target = Math.max(water.floor + DIVE.bottomClearance, water.y - feetBelowSurface);
  return clamp((target - foot) * 9 - 4.6 * velocity, -4.1, 5.8);
}

export function diveHasSurfaced(water, foot) {
  return !diveWater(water) || foot + DIVE.eyeHeight >= water.y + 0.26;
}
