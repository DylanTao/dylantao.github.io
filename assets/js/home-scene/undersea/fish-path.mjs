import { SEA_LEVEL } from "../sea-optics.mjs";

// The two ends of the kelp forest are farther apart than twice the
// clearest visibility. Share the existing silver fish across three depths.
const shoals = [
  { x: -4.1, z: -41.3, drop: 0 },
  { x: -5.4, z: -55.7, drop: 3 },
  { x: -6.1, z: -69.9, drop: 6.95 },
];

export function swim(stock, seconds, eye, transform, bedAt, excluded) {
  const { mesh, tracks, orange } = stock;
  const rate = orange ? 0.38 : 0.5;
  // Keep the whole shoal's drift slower than the smallest fish's turn.
  // In circular coordinates (z / 0.83), drift peaks at 0.175 m/s and
  // the tightest orbit travels at 0.45 × 0.5 = 0.225 m/s. Otherwise
  // opposing velocities can cancel and flip the nose in a single frame.
  const driftRateX = 0.095;
  const driftRateZ = 0.08;
  const driftX = orange ? 0 : Math.sin(seconds * driftRateX) * 1.45;
  const driftZ = orange ? 0 : Math.sin(seconds * driftRateZ) * 1.12;
  const speedX = orange ? 0 : 1.45 * driftRateX * Math.cos(seconds * driftRateX);
  const speedZ = orange ? 0 : 1.12 * driftRateZ * Math.cos(seconds * driftRateZ);
  for (let i = 0; i < tracks.length; i++) {
    const a = tracks[i],
      t = seconds * rate + (orange ? a.phase : i * 0.115),
      origin = orange ? a : shoals[i % shoals.length],
      x = origin.x + driftX + Math.cos(t) * a.radius,
      z = origin.z + driftZ + Math.sin(t) * a.radius * 0.83;
    const bed = bedAt(x, z);
    const show = bed && !excluded(x, z) && bed.height < SEA_LEVEL - 1.02;
    const y = show
      ? Math.max(bed.height + 0.23, SEA_LEVEL - a.depth - (orange ? 0 : origin.drop) + Math.sin(t * 1.4 + a.phase) * 0.13)
      : SEA_LEVEL - 18;
    // Face the tangent of the moving school, including its drift and rise.
    let vx = -Math.sin(t) * a.radius * rate + speedX;
    let vz = Math.cos(t) * a.radius * rate * 0.83 + speedZ;
    let vy = show && y > bed.height + 0.23 ? Math.cos(t * 1.4 + a.phase) * 0.13 * 1.4 * rate : 0;
    const p = transform.position.set(x, y, z);
    const dx = eye ? x - eye.x : Infinity;
    const dy = eye ? y - eye.y : 0;
    const dz = eye ? z - eye.z : 0;
    const r2 = dx * dx + dy * dy + dz * dz;
    const reach = orange ? 1.35 : 0.95;
    if (show && r2 < reach * reach) {
      // Choose one passing side from the relative approach. Recomputing the
      // sign at closest approach would send a fish straight through the eye.
      if (!a.passing) {
        const moved = Number.isFinite(a.dx) && Math.hypot(dx - a.dx, dz - a.dz) > 1e-6;
        const ux = moved ? dx - a.dx : vx;
        const uz = moved ? dz - a.dz : vz;
        const sign = dz * ux - dx * uz < 0 ? -1 : 1;
        const speed = Math.hypot(ux, uz);
        a.sideX = speed ? (-uz * sign) / speed : 1;
        a.sideZ = speed ? (ux * sign) / speed : 0;
        a.passing = true;
      }
      // The bend and its derivative vanish at the edge. Steer the nose along
      // the bent path in world space, independent of the visitor's speed.
      const u = 1 - r2 / (reach * reach);
      const width = orange ? 0.63 : 0.42;
      const bend = u * u * width;
      const slope = (-4 * width * u * (dx * vx + dy * vy + dz * vz)) / (reach * reach);
      const sx = x + a.sideX * bend;
      const sz = z + a.sideZ * bend;
      const bottom = bedAt(sx, sz);
      const open = bottom && bottom.height < SEA_LEVEL - 1.02 && !excluded(sx, sz);
      if (open) {
        p.set(sx, Math.max(y, bottom.height + 0.23), sz);
        vx += a.sideX * slope;
        vz += a.sideZ * slope;
      }
      // A turn by the swimmer or a rock can block the chosen lane. Use
      // the water column over the same patch of bed for the last few cm.
      const clearance = orange ? 0.53 : 0.34;
      const floor = (open ? bottom : bed).height + 0.23;
      const px = p.x - eye.x,
        pz = p.z - eye.z;
      const curvature = orange ? 0.7 : 0.47;
      const cap = clearance - (px * px + pz * pz) / curvature;
      const correction = cap - (a.lift ? a.lift * (p.y - eye.y) : Math.abs(p.y - eye.y));
      if (correction > 0) {
        // A parabola around the eye has a bounded slope, unlike the vertical
        // edge of a sphere. Hold this side even if the fish's bob changes sign.
        if (!a.lift) a.lift = eye.y - clearance >= floor && (p.y < eye.y || eye.y + clearance > SEA_LEVEL - 0.23) ? -1 : 1;
        p.y = Math.max(floor, eye.y + a.lift * cap);
        const tangent = (-2 * a.lift * (px * vx + pz * vz)) / curvature;
        vy += (tangent - vy) * Math.min(1, correction / 0.14);
      } else {
        a.lift = 0;
      }
    } else {
      a.passing = false;
      a.lift = 0;
    }
    a.dx = dx;
    a.dz = dz;
    transform.rotation.set(0, Math.atan2(-vz, vx), Math.atan2(vy, Math.max(0.22, Math.hypot(vx, vz))), "YZX");
    transform.scale.setScalar(show ? a.size : 0.001);
    transform.updateMatrix();
    mesh.setMatrixAt(i, transform.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
}
