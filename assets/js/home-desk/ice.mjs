// Ice after it clears the mug. Positions are centres in desk pixels, +y up,
// +z towards the visitor. Velocities are px/s. The caller owns the clock.
const gravity = 4300;
const density = 0.917; // cubic pixels of liquid water per cubic pixel of ice
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

// Height from the centre to the lowest corner of a tumbling XYZ Euler box.
// Once a face lies flat the centre is exactly half a side above the desk.
function support(p) {
  const a = Math.sin(p.rx) * Math.sin(p.ry),
    b = Math.cos(p.rx);
  const c = Math.cos(p.rz),
    s = Math.sin(p.rz);
  return p.size * 0.5 * (Math.abs(a * c + b * s) + Math.abs(b * c - a * s) + Math.abs(Math.sin(p.rx) * Math.cos(p.ry)));
}

function move(p, dt, spill) {
  if (p.settled) {
    p.rest += dt;
    return;
  }
  p.x += p.vx * dt;
  p.z += p.vz * dt;
  p.ry += p.spin * dt;
  if (!p.grounded) {
    p.rx += clamp(p.vz / p.size, -8, 8) * dt * 0.42;
    p.rz -= clamp(p.vx / p.size, -8, 8) * dt * 0.42;
    p.y += (p.vy - gravity * dt * 0.5) * dt;
    p.vy -= gravity * dt;
    const floor = support(p);
    if (p.y > floor) return;
    p.y = floor;
    if (p.vy > 0) return;
  }
  const paper = spill?.isPaper(p.x, p.z);
  const wet = clamp((spill?.at(p.x, p.z) ?? 0) / 0.8, 0, 1);
  if (!p.grounded) {
    // A bounce sheds both vertical and sliding energy. A wet patch
    // cushions the landing but lubricates the subsequent slide.
    p.vy *= -(paper ? 0.13 : 0.24 - 0.08 * wet);
    const keep = paper ? 0.66 : 0.79 + 0.1 * wet;
    p.vx *= keep;
    p.vz *= keep;
    p.spin *= 0.7;
    if (p.vy > 36) return;
    p.vy = 0;
    p.grounded = true;
  }

  const speed = Math.hypot(p.vx, p.vz);
  const friction = paper ? 0.21 - 0.05 * wet : 0.12 - 0.084 * wet;
  const keep = speed > 0 ? Math.max(0, 1 - (gravity * friction * dt) / speed) : 0;
  p.vx *= keep;
  p.vz *= keep;
  p.spin *= Math.exp(-6 * dt);
  const damping = Math.exp(-21 * dt);
  p.rx *= damping;
  p.rz *= damping;
  if (!keep && Math.abs(p.spin) < 0.04 && Math.abs(p.rx) + Math.abs(p.rz) < 0.005) {
    p.settled = true;
    p.spin = p.rx = p.rz = 0;
  }
  p.y = support(p);
}

function blocked(x, z, r, walls) {
  for (const wall of walls) {
    if (x > wall.left - r && x < wall.right + r && z > (wall.back ?? -Infinity) - r && z < wall.front + r) return true;
  }
  return false;
}

// Keep the whole footprint inside the lip. The grid's outer two cells
// cannot accept water, so allow room for melting even for small chips.
function confine(p, spill) {
  if (!spill?.bounds) return;
  const { left, right, back, front } = spill.bounds;
  const r = p.size * Math.SQRT1_2;
  const padding = Math.max(r, spill.cell ? 2.5 * Math.max(spill.cell[0], spill.cell[1]) : 0);
  const dx = Math.min(padding, (right - left) * 0.5),
    dz = Math.min(padding, (front - back) * 0.5);
  const x0 = left + dx,
    x1 = right - dx,
    z0 = back + dz,
    z1 = front - dz;
  let x = clamp(p.x, x0, x1),
    z = clamp(p.z, z0, z1);
  // A remeasurement can move the plinth and sleeve over a landed cube.
  // Their clearances may overlap. Test the nearest unobstructed face or
  // corner against both, otherwise one can push a piece inside the other.
  const walls = spill.walls;
  if (walls?.length && blocked(x, z, r, walls)) {
    const xs = [x],
      zs = [z];
    for (const wall of walls) {
      xs.push(wall.left - r, wall.right + r);
      zs.push((wall.back ?? -Infinity) - r, wall.front + r);
    }
    let nearest = Infinity;
    for (const cx of xs)
      for (const cz of zs) {
        if (cx < x0 || cx > x1 || cz < z0 || cz > z1 || blocked(cx, cz, r, walls)) continue;
        const distance = (p.x - cx) ** 2 + (p.z - cz) ** 2;
        if (distance < nearest) {
          x = cx;
          z = cz;
          nearest = distance;
        }
      }
  }
  if ((x - p.x) * p.vx < 0) p.vx *= -0.26;
  if ((z - p.z) * p.vz < 0) p.vz *= -0.26;
  p.x = x;
  p.z = z;
}

// Test both horizontal axes of each rotating square. Resolve on the axis
// with the least penetration. The two pieces share that displacement and
// the impact impulse by inverse mass. Cubes settle side by side, never stacked.
function separate(a, b) {
  const x = b.x - a.x,
    z = b.z - a.z;
  const reach = (a.size + b.size) * 0.5;
  if (Math.abs(a.y - b.y) >= reach || x * x + z * z >= 2 * reach * reach) return false;
  const angle = a.ry - b.ry;
  const projected = Math.abs(Math.cos(angle)) + Math.abs(Math.sin(angle));
  let overlap = Infinity,
    nx = 0,
    nz = 0;
  for (let i = 0; i < 2; i++) {
    const base = i ? b : a,
      other = i ? a : b;
    const extent = 0.5 * (base.size + other.size * projected);
    const c = Math.cos(base.ry),
      s = Math.sin(base.ry);
    const dx = x * c - z * s,
      dz = x * s + z * c;
    const across = extent - Math.abs(dx),
      along = extent - Math.abs(dz);
    if (across < 1e-6 || along < 1e-6) return false;
    if (across < overlap) {
      overlap = across;
      nx = dx < 0 ? -c : c;
      nz = dx < 0 ? s : -s;
    }
    if (along < overlap) {
      overlap = along;
      nx = dz < 0 ? -s : s;
      nz = dz < 0 ? -c : c;
    }
  }
  const wa = b.water / (a.water + b.water),
    wb = 1 - wa;
  a.x -= overlap * wa * nx;
  a.z -= overlap * wa * nz;
  b.x += overlap * wb * nx;
  b.z += overlap * wb * nz;
  const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
  if (closing > 0) {
    const impulse = 1.24 * closing;
    a.vx -= impulse * wa * nx;
    a.vz -= impulse * wa * nz;
    b.vx += impulse * wb * nx;
    b.vz += impulse * wb * nz;
    a.settled = b.settled = false;
  }
  return true;
}

// The pieces array remains live across reset. measure() reports volumes in
// cubic desk pixels of water. Calling step with a deposit function hands
// meltwater to the film. A false result keeps that water pending for retry.
export function createIce() {
  const pieces = [];
  let released = 0,
    melted = 0,
    serial = 0;

  function release({ x, y, z, vx = 0, vy = 0, vz = 0, size }) {
    if (!(size > 0) || ![x, y, z, vx, vy, vz, size].every(Number.isFinite)) return false;
    const water = density * size ** 3;
    if (!Number.isFinite(water) || water <= 0) return false;
    const ry = (++serial * 2.399963) % (2 * Math.PI);
    pieces.push({
      x,
      y: Math.max(size / 2, y),
      z,
      vx,
      vy,
      vz,
      size,
      rx: 0,
      ry,
      rz: 0,
      spin: Math.sin(ry) * 5,
      grounded: false,
      settled: false,
      initial: size,
      water,
      rest: 0,
      lifetime: clamp(size * 15, 120, 240),
    });
    released += water;
    return true;
  }

  // A passing paw can skid a loose cube, but cannot reach a flying one.
  // Limit the resulting speed even if successive footfalls hit the same cube.
  function nudge(x, z) {
    let brushed = false;
    for (const p of pieces) {
      if (!p.grounded) continue;
      const dx = p.x - x,
        dz = p.z - z;
      const distance = Math.hypot(dx, dz);
      const reach = 0.56 * p.size + 5;
      if (distance >= reach) continue;
      const speed = 84 * (1 - (0.55 * distance) / reach);
      p.vx = speed * (distance ? dx / distance : 1);
      p.vz = speed * (distance ? dz / distance : 0);
      p.spin = 2.1 * (dz < 0 ? 1 : -1);
      p.settled = false;
      brushed = true;
    }
    return brushed;
  }

  function resolve(spill) {
    for (let pass = 0; pass < 5; pass++) {
      for (const p of pieces) confine(p, spill);
      let overlap = false;
      for (let i = 0; i < pieces.length; i++)
        for (let j = 0; j < i; j++) {
          if (separate(pieces[i], pieces[j])) overlap = true;
        }
      if (!overlap) return;
    }
    for (const p of pieces) confine(p, spill);
  }

  const moving = () => pieces.some((p) => !p.settled);
  function step(seconds, spill, deposit) {
    if (!pieces.length || !Number.isFinite(seconds) || seconds <= 0) return;
    // Subdivide only the short flight and slide. A minute at rest is one
    // evaluation and at most one deposit per cube, even after a long pause.
    let left = seconds;
    while (left > 0 && moving()) {
      let dt = Math.min(left, 1 / 120);
      // Limit horizontal travel before testing the next obstacle.
      for (const p of pieces) {
        const speed = Math.max(Math.abs(p.vx), Math.abs(p.vz));
        const stride = Math.max(0.5, p.size * 0.45);
        if (speed * dt > stride) dt = stride / speed;
      }
      for (const p of pieces) move(p, dt, spill);
      resolve(spill);
      left -= dt;
    }
    if (left > 0) resolve(spill);
    for (let i = pieces.length - 1; i >= 0; i--) {
      const p = pieces[i];
      if (!p.settled) continue;
      p.rest += left;
      // Diffusion-limited approximation: squared side decreases linearly.
      // Use differences of remaining mass so the final fraction isn't lost.
      const size = p.initial * Math.sqrt(Math.max(0, 1 - p.rest / p.lifetime));
      const water = density * size ** 3;
      const amount = p.water - water;
      if (amount <= 0 || !deposit || deposit(p.x, p.z, amount) === false) continue;
      melted += amount;
      p.size = size;
      p.water = water;
      p.y = size / 2;
      if (!size) pieces.splice(i, 1);
    }
  }

  return {
    pieces,
    release,
    nudge,
    step,
    get moving() {
      return moving();
    },
    get remaining() {
      return pieces.length > 0;
    },
    reset() {
      pieces.length = 0;
      released = melted = serial = 0;
    },
    measure() {
      return { count: pieces.length, released, remaining: pieces.reduce((sum, p) => sum + p.water, 0), melted, moving: moving() };
    },
  };
}
