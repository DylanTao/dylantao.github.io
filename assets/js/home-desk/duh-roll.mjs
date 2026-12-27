// A single trip across the bottom of the player. Coordinates here are desk pixels,
// not client pixels. The page only paints the arcs outside the WebGL canvas.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const mix = (a, b, t) => a + (b - a) * t;
const turn = 2 * Math.PI;
const step = 1 / 60;

export function deskRoll(input, patch, effects) {
  const { plane, radius: cup, left, right, front, rise } = patch;
  const { from, home, guided, still } = input;
  const radius = clamp(cup * 0.41, 17, 24);
  const edge = radius * 0.75;
  const limit = { left: left + edge, right: right - edge, front: front - edge };
  const side = from.x < patch.x ? -1 : 1;
  const speed = Math.hypot(input.vx, input.vy / plane);
  const aimed = !guided && speed > 115;
  const factor = Math.min(1, 610 / Math.max(1, speed));
  // A keyboard toss starts just short of the pool. A hand toss keeps its direction.
  let vx = aimed ? input.vx * factor : -side * (guided ? 345 : 195);
  let vz = aimed ? (input.vy / plane) * factor : guided ? 86 : 36;
  let x = guided ? patch.x + (still ? 0 : side * 2.1 * radius) : from.x;
  let z = guided ? patch.z - (still ? 0 : radius * 0.45) : (from.y + radius * rise) / plane;
  x = clamp(x, limit.left, limit.right);
  z = clamp(z, 0, limit.front);
  // Keep the body out of the ceramic, including on a drop right over its foot.
  function clearCup() {
    const d = Math.hypot(x, z),
      keep = cup * 0.85 + radius;
    if (d >= keep) return;
    const nx = d ? x / d : 0,
      nz = d ? z / d : 1;
    x = nx * keep;
    z = nz * keep;
    const into = Math.min(0, vx * nx + vz * nz);
    vx -= 1.27 * into * nx;
    vz -= 1.27 * into * nz;
  }
  clearCup();
  const project = () => ({ x, y: plane * z - rise * radius });
  const start = project();
  const flight = clamp(Math.hypot(from.x - x, from.y - start.y) / 1150, 0.07, 0.48);
  const landing = clamp(210 + Math.hypot(vx, vz) * 0.55, 220, 550);
  let elapsed = 0,
    pending = 0,
    age = 0,
    angle = 0,
    landed = false,
    finished = false,
    wet = 0,
    released = 0;
  let end = 0,
    restAngle = 0,
    returnTime = 0;
  function arc(a, b, t, out) {
    const lift = Math.min(75, 12 + Math.hypot(a.x - b.x, a.y - b.y) * 0.2);
    input.page(out ? "return" : "flight", mix(a.x, b.x, t), mix(a.y, b.y, t) - 4 * lift * t * (1 - t), mix(1, radius / 29, out ? 1 - t : t));
  }
  // Test the same vertical clearance we draw during the landing bounce.
  const hop = () => Math.max(0, age * (landing * 0.29 - 900 * age));
  function touch(impact) {
    const result = effects.contact(x, z, radius, vx, vz, impact, hop());
    wet = Math.min(1, wet + result.picked / 85);
    // A glancing collision changes velocity along the normal only.
    // Apply the equal and opposite reaction before rolling resistance.
    if (result.reaction) {
      const r = result.reaction;
      vx += r.vx ?? 0;
      vz += r.vz ?? 0;
      x += r.x ?? 0;
      z += r.z ?? 0;
      clearCup();
      x = clamp(x, limit.left, limit.right);
      z = clamp(z, 0, limit.front);
    }
    const damping = result.wet ? 0.941 : 0.955;
    vx *= damping;
    vz *= damping;
  }
  function roll() {
    const lastX = x,
      lastZ = z;
    x += vx * step;
    z += vz * step;
    clearCup();
    // Transfer the incoming shove before Duh braces at the lip. The
    // little feet can catch the edge, a cube or a pearl keeps going.
    x = clamp(x, limit.left, limit.right);
    z = clamp(z, 0, limit.front);
    if (Math.hypot(vx, vz) > 8) touch(0);
    if ((x <= limit.left && vx < 0) || (x >= limit.right && vx > 0)) vx *= -0.33;
    if ((z <= 0 && vz < 0) || (z >= limit.front && vz > 0)) vz *= -0.33;
    angle += (x - lastX + (z - lastZ) * 0.32) / radius;
    if (Math.hypot(vx, vz) < 16 || age >= 0.88) {
      end = age;
      restAngle = angle;
      returnTime = end + (wet ? 1.07 : 0.63);
    }
  }
  function pose(state, shake = 0, blink = 0, hop = 0) {
    const p = project();
    input.page(state, p.x, p.y - hop * rise, radius / 29);
    effects.pose({ x, y: radius + hop, z, radius, roll: angle, yaw: clamp(vx / 900, -0.28, 0.28), shake, wet, blink, phase: elapsed });
  }
  return {
    tick(dt) {
      if (finished || !Number.isFinite(dt) || dt < 0) return;
      elapsed += dt;
      if (still) {
        if (!landed) {
          landed = true;
          touch(0);
          pose(wet ? "wet" : "rest");
        }
        return;
      }
      // Advance loose pieces up to each contact, never a whole frame
      // at the velocity of its final collision. Split at touchdown too.
      if (elapsed < flight) {
        effects.advance?.(dt);
        arc(from, start, elapsed / flight, false);
        return;
      }
      if (!landed) {
        landed = true;
        const airborne = clamp(flight - (elapsed - dt), 0, dt);
        if (airborne) effects.advance?.(airborne);
        dt -= airborne;
        touch(landing);
      }
      while (pending + dt >= step - 1e-10) {
        const untilContact = Math.min(dt, step - pending);
        effects.advance?.(untilContact);
        dt -= untilContact;
        pending = 0;
        age += step;
        if (!end) roll();
      }
      if (dt > 0) effects.advance?.(dt);
      pending += dt;
      if (!end) {
        pose("roll", 0, Math.max(0, 1 - age * 9), hop());
        return;
      }
      const recovery = age - end;
      const t = clamp(recovery / 0.24, 0, 1);
      angle = mix(restAngle, Math.round(restAngle / turn) * turn, t * t * (3 - 2 * t));
      if (age < returnTime) {
        const u = clamp((recovery - 0.26) / 0.53, 0, 1);
        const shake = wet ? Math.sin(u * turn * 3) * Math.sin(u * Math.PI) : 0;
        while (wet && released < 9 && u > (released + 0.5) / 10) {
          effects.flick(x, z, radius, released++);
          wet *= 0.8;
        }
        pose(u > 0 && u < 1 && wet ? "shake" : "rest", shake, Math.abs(shake) * 0.96);
        return;
      }
      const p = project();
      const duration = clamp(Math.hypot(home.x - x, home.y - p.y) / 980, 0.25, 0.6);
      const progress = Math.min(1, (age - returnTime) / duration);
      effects.pose(null);
      arc(p, home, progress, true);
      if (progress >= 1) this.finish();
    },
    finish() {
      if (finished) return;
      finished = true;
      effects.drain(x, z);
      effects.pose(null);
      input.finish();
    },
  };
}
