// Ice after it clears the mug. Positions are centres in desk pixels, +y up,
// +z towards the visitor. Velocities are px/s. The caller owns the clock.
const gravity = 4300;
const drop = 170; // same depth as the drips falling past the desk
const deskEdges = { left: true, right: true, front: true };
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
    if (p.falling) return;
    const floor = support(p);
    if (p.y > floor) return;
    p.y = floor;
    if (p.vy > 0) return;
  }
  const paper = spill?.isPaper(p.x, p.z);
  const wet = clamp((spill?.at(p.x, p.z) ?? 0) / 0.8, 0, 1);
  // Optical wetting history, independent of the meltwater budget. A cube
  // crossing the lip still reflects the colour of the drink on its faces.
  p.wetting = Math.max(wet, p.wetting * (1 - dt * 6));
  if (wet && (p.vy < -35 || Math.abs(p.vx) + Math.abs(p.vz) > 10)) {
    // Couple a splash on contact and a smaller wake during the slide.
    // disturb takes a 60 Hz rolling velocity and a one-shot landing speed.
    const roll = dt * 60 * 0.55;
    spill.disturb?.(p.x, p.z, p.size * 0.66, p.vx * roll, p.vz * roll, -p.vy * 0.26);
  }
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

// A centre of mass past the lip loses its support. The other sides of
// the spill grid are just the crop of the picture, not railings. Cubes
// can slide through the crop until their entire footprint is out of view.
function confine(p, spill) {
  if (!spill?.bounds || p.falling || p.cropped) return;
  const { left, right, back, front } = spill.bounds;
  const r = p.size * Math.SQRT1_2;
  const edges = spill.edges ?? deskEdges;
  if ((edges.left && p.x < left) || (edges.right && p.x > right) || (edges.front && p.z > front)) {
    p.falling = true;
    p.grounded = p.settled = false;
    return;
  }
  if (p.x < left - r || p.x > right + r || p.z < back - r || p.z > front + r) {
    p.cropped = true;
    return;
  }
  let x = p.x,
    z = p.z;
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
        if (cx < left || cx > right || cz < back || cz > front || blocked(cx, cz, r, walls)) continue;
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
  if (a.falling || b.falling || a.cropped || b.cropped) return false;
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
    lost = 0,
    fallen = 0,
    impacts = 0,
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
      falling: false,
      cropped: false,
      touching: false,
      wetting: 0,
      initial: size,
      water,
      rest: 0,
      lifetime: clamp(size * 15, 120, 240),
    });
    released += water;
    return true;
  }

  // Duh meets the nearest point on each rotating square. Transfer the
  // closing velocity along the contact normal, so a glancing strike deflects
  // a cube and sets it spinning. Count a sustained shove as one impact.
  function strike(x, z, radius, vx, vz) {
    if (!(radius > 0) || ![x, z, radius, vx, vz].every(Number.isFinite)) return false;
    const speed = Math.hypot(vx, vz);
    if (speed > 650) {
      vx *= 650 / speed;
      vz *= 650 / speed;
    }
    let struck = false;
    for (const p of pieces) {
      if (!p.grounded) continue;
      const c = Math.cos(p.ry),
        s = Math.sin(p.ry),
        half = 0.5 * p.size;
      const dx = p.x - x,
        dz = p.z - z,
        across = clamp(dx * c - dz * s, -half, half),
        along = clamp(dx * s + dz * c, -half, half);
      let nx = dx - (across * c + along * s),
        nz = dz - (along * c - across * s),
        d = Math.hypot(nx, nz);
      if (d >= radius) {
        p.touching = false;
        continue;
      }
      // A fast landing can place Duh's centre inside the footprint.
      if (d < 1e-6) {
        nx = dx;
        nz = dz;
        d = Math.hypot(nx, nz);
        if (d < 1e-6) {
          nx = vx;
          nz = vz;
          d = Math.hypot(nx, nz);
        }
      }
      if (!d) continue;
      nx /= d;
      nz /= d;
      const closing = (vx - p.vx) * nx + (vz - p.vz) * nz;
      if (closing <= 0) continue;
      const impulse = Math.min(640, closing * (p.touching ? 1 : 1.17));
      p.vx += impulse * nx;
      p.vz += impulse * nz;
      p.spin = clamp(p.spin + (3 * impulse * (dx * nz - dz * nx)) / (p.size * p.size), -17, 17);
      p.settled = false;
      if (!p.touching) {
        struck = p.touching = true;
        impacts++;
      }
    }
    return struck;
  }

  function resolve(spill) {
    for (let pass = 0; pass < 5; pass++) {
      for (const p of pieces) confine(p, spill);
      let overlap = false;
      for (let i = 0; i < pieces.length; i++)
        for (let j = 0; j < i; j++) {
          if (separate(pieces[i], pieces[j])) overlap = true;
        }
      if (!overlap) break;
      if (pass === 4) for (const p of pieces) confine(p, spill);
    }
    for (let i = pieces.length - 1; i >= 0; i--) {
      const p = pieces[i];
      if (p.cropped || (p.falling && p.y < -drop)) {
        lost += p.water;
        if (p.falling) fallen++;
        pieces.splice(i, 1);
      }
    }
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
      if (amount <= 0 || !deposit) continue;
      // A small cube can stop overhanging a border. Melt into the nearest
      // liquid cell, inside the two-cell dry margin of the film solver.
      let { x, z } = p;
      if (spill?.cell && spill.bounds) {
        const { left, right, back, front } = spill.bounds;
        const pad = 2.5 * Math.max(...spill.cell);
        x = clamp(x, left + pad, right - pad);
        z = clamp(z, back + pad, front - (spill.edges?.front ? 0.5 * spill.cell[1] : pad));
      }
      if (deposit(x, z, amount) === false) continue;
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
    strike,
    step,
    get moving() {
      return moving();
    },
    get remaining() {
      return pieces.length > 0;
    },
    reset() {
      pieces.length = 0;
      released = melted = lost = fallen = impacts = serial = 0;
    },
    measure() {
      return {
        count: pieces.length,
        released,
        remaining: pieces.reduce((sum, p) => sum + p.water, 0),
        melted,
        lost,
        fallen,
        falling: pieces.filter((p) => p.falling).length,
        impacts,
        moving: moving(),
      };
    },
  };
}
