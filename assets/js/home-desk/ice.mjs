// Ice and pearls after they clear the mug. Positions are centres in desk pixels, +y up,
// +z towards the visitor. Velocities are px/s. The caller owns the clock.
// The same piece presents the same face on either side of the lip.
export const exitYaw = (order) => ((order + 1) * 2.399963) % (2 * Math.PI);

const gravity = 4300;
const drop = 170; // same depth as the drips falling past the desk
const deskEdges = { left: true, right: true, front: true };
const density = 0.917; // cubic pixels of liquid water per cubic pixel of ice
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

// Height from the centre to the lowest corner of a tumbling XYZ Euler box.
// Once a face lies flat the centre is exactly half a side above the desk.
function support(p) {
  if (p.pearl) return p.size / 2;
  const a = Math.sin(p.rx) * Math.sin(p.ry),
    b = Math.cos(p.rx);
  const c = Math.cos(p.rz),
    s = Math.sin(p.rz);
  return p.size * 0.5 * (Math.abs(a * c + b * s) + Math.abs(b * c - a * s) + Math.abs(Math.sin(p.rx) * Math.cos(p.ry)));
}

function loseSupport(p) {
  p.falling = true;
  p.grounded = p.settled = p.touching = false;
}

// A slow cube still has a face on the lip as its centre passes. In the
// vertical section across that edge, s is the distance the bottom face
// has slid over it, h the height of the centre above that face. The lip
// pushes along the face normal and supplies the torque that tips the ice.
function tip(p, dt) {
  const e = p.edge;
  const { nx, nz, h } = e;
  const inertia = (p.size * p.size) / 6; // about the centre, per unit mass
  while (dt > 0 && e.supported) {
    const { angle, omega, s, speed } = e;
    const c = Math.cos(angle),
      b = Math.sin(angle);
    const reach = (p.size / 2) * (Math.abs(Math.cos(p.ry)) + Math.abs(Math.sin(p.ry)));
    // The normal force vanishes when gravity alone keeps contact.
    const load = gravity * c - (2 * speed + h * omega) * omega;
    if (load <= 0 || s >= reach) {
      e.supported = false;
      break;
    }
    const t = Math.min(dt, 1 / 480);
    const torque = (s * load) / (inertia + s * s);
    const slide = gravity * b + s * omega * omega - h * torque;
    e.angle += (omega + 0.5 * torque * t) * t;
    e.omega += torque * t;
    e.s += (speed + 0.5 * slide * t) * t;
    e.speed += slide * t;
    const cos = Math.cos(e.angle),
      sin = Math.sin(e.angle);
    const out = e.s * cos + h * sin;
    p.y = h * cos - e.s * sin;
    const velocity = e.speed * cos + p.y * e.omega;
    p.vy = -e.speed * sin - out * e.omega;
    if (nx) {
      p.x = e.lip + nx * out;
      p.vx = nx * velocity;
      p.z += p.vz * t;
    } else {
      p.x += p.vx * t;
      p.z = e.lip + nz * out;
      p.vz = nz * velocity;
    }
    p.ry += p.spin * t;
    dt -= t;
  }
  // Keep both the tangent velocity and the turn at separation.
  if (dt > 0) {
    e.angle += e.omega * dt;
    integrate(p, dt, null, dt, 0);
  }
}

// Rolling resistance for the pearl and sliding resistance for ice. A
// deeper film resists the little sphere but lubricates a sliding chip.
function resistance(p, paper, wet) {
  const friction = p.pearl ? (paper ? 0.095 : 0.065) + 0.045 * wet : paper ? 0.21 - 0.05 * wet : 0.12 - 0.084 * wet;
  return gravity * friction;
}

// Integrate friction up to rest or loss of support. The horizontal path
// is velocity * travel, where travel = t - 0.5 * deceleration / speed * t².
// Splitting an interval to meet Duh must not change the stopping distance.
function move(p, dt, spill) {
  if (p.edge) return tip(p, dt);
  if (p.settled) {
    if (!p.pearl) p.rest += dt;
    return;
  }
  let rate = 0;
  if (p.grounded && (p.vx || p.vz)) {
    const wet = clamp((spill?.at(p.x, p.z) ?? 0) / 0.8, 0, 1);
    rate = resistance(p, spill?.isPaper(p.x, p.z), wet) / Math.hypot(p.vx, p.vz);
  }
  const sliding = rate > 0 ? Math.min(dt, 1 / rate) : dt;
  const travel = sliding * (1 - 0.5 * rate * sliding);
  if (!p.falling && spill?.bounds) {
    const { left, right, front } = spill.bounds;
    const edges = spill.edges ?? deskEdges;
    const side = edges.left && p.vx < 0 ? (left - p.x) / p.vx : edges.right && p.vx > 0 ? (right - p.x) / p.vx : Infinity;
    const end = edges.front && p.vz > 0 ? (front - p.z) / p.vz : Infinity;
    const toLip = Math.min(side, end);
    if (toLip < travel) {
      if (toLip > 0) {
        const t = (2 * toLip) / (1 + Math.sqrt(Math.max(0, 1 - 2 * rate * toLip)));
        integrate(p, t, spill, toLip, rate);
        dt -= t;
      }
      const nx = side < end ? Math.sign(p.vx) : 0;
      const nz = side < end ? 0 : 1;
      const speed = nx * p.vx + nz * p.vz;
      // A flat cube sliding slower than a fall through half its side
      // can tip appreciably. Launched pieces and pearls fly straight on.
      if (p.grounded && !p.pearl && p.y <= p.size * 0.525 && speed > 0 && speed * speed < gravity * p.y) {
        p.edge = { nx, nz, lip: nx ? p.x : p.z, h: p.y, s: 0, speed, angle: 0, omega: 0, supported: true };
      }
      loseSupport(p);
      if (p.edge) return tip(p, dt);
      integrate(p, dt, spill, dt, 0);
      return;
    }
  }
  integrate(p, dt, spill, travel, rate);
}

function integrate(p, dt, spill, travel, rate) {
  p.x += p.vx * travel;
  p.z += p.vz * travel;
  p.ry += p.spin * (p.grounded ? -Math.expm1(-6 * dt) / 6 : dt);
  if (p.pearl && p.grounded) {
    p.rx += (2 * p.vz * travel) / p.size;
    p.rz -= (2 * p.vx * travel) / p.size;
  }
  if (!p.grounded) {
    if (!p.edge) {
      p.rx += clamp(p.vz / p.size, -8, 8) * dt * 0.42;
      p.rz -= clamp(p.vx / p.size, -8, 8) * dt * 0.42;
    }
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
  p.wetting = Math.max(wet, p.wetting * Math.exp(-6 * dt));
  if (spill?.disturb && (p.vy < -35 || Math.abs(p.vx) + Math.abs(p.vz) > 10)) {
    // Couple a splash on contact and a smaller wake during the slide.
    // disturb takes a 60 Hz rolling velocity and a one-shot landing speed.
    const roll = dt * 60 * 0.55;
    spill.disturb(p.x, p.z, p.size * 0.66, p.vx * roll, p.vz * roll, -p.vy * 0.26);
  }
  if (!p.grounded) {
    // A bounce sheds both vertical and sliding energy. A wet patch
    // cushions the landing but lubricates the subsequent slide.
    p.vy *= -(p.pearl ? 0.14 - 0.06 * wet : paper ? 0.13 : 0.24 - 0.08 * wet);
    const keep = p.pearl ? 0.8 : paper ? 0.66 : 0.79 + 0.1 * wet;
    p.vx *= keep;
    p.vz *= keep;
    p.spin *= 0.7;
    if (p.vy > 36) return;
    p.vy = 0;
    p.grounded = true;
  }

  const keep = rate > 0 ? Math.max(0, 1 - rate * dt) : p.vx || p.vz ? 1 : 0;
  p.vx *= keep;
  p.vz *= keep;
  p.spin *= Math.exp(-6 * dt);
  if (!p.pearl) {
    const damping = Math.exp(-21 * dt);
    p.rx *= damping;
    p.rz *= damping;
  }
  if (!keep && Math.abs(p.spin) < 0.04 && (p.pearl || Math.abs(p.rx) + Math.abs(p.rz) < 0.005)) {
    p.settled = true;
    p.spin = 0;
    if (!p.pearl) p.rx = p.rz = 0;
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
  const r = p.size * (p.pearl ? 0.5 : Math.SQRT1_2);
  const edges = spill.edges ?? deskEdges;
  if ((edges.left && p.x < left) || (edges.right && p.x > right) || (edges.front && p.z > front)) {
    loseSupport(p);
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

// The normal points from the sphere to the other piece. Account for height:
// a small sphere can pass under the outer curve of a larger one. For a box,
// project onto the nearest point of its rotating footprint. A centre already
// inside the box exits along the nearest face, even when it has no speed.
function sphereContact(x, y, z, radius, p, vx, vz) {
  const dx = p.x - x,
    dz = p.z - z,
    half = p.size / 2;
  const vertical = Math.max(0, Math.abs(p.y - y) - (p.pearl ? 0 : half));
  const reach = radius + (p.pearl ? half : 0);
  if (vertical >= reach) return null;
  const width = Math.sqrt(reach * reach - vertical * vertical);
  let nx = dx,
    nz = dz;
  if (!p.pearl) {
    const c = Math.cos(p.ry),
      s = Math.sin(p.ry);
    const u = dx * c - dz * s,
      v = dx * s + dz * c;
    const a = clamp(u, -half, half),
      b = clamp(v, -half, half);
    if (a === u && b === v) {
      if (Math.max(Math.abs(u), Math.abs(v)) < 1e-6) {
        const speed = Math.hypot(vx, vz);
        nx = speed ? vx / speed : 1;
        nz = speed ? vz / speed : 0;
        const span = half / Math.max(Math.abs(nx * c - nz * s), Math.abs(nx * s + nz * c));
        return { nx, nz, overlap: width + span };
      }
      const across = Math.abs(u) > Math.abs(v);
      const sign = Math.sign(across ? u : v);
      return {
        nx: sign * (across ? c : s),
        nz: sign * (across ? -s : c),
        overlap: width + half - Math.abs(across ? u : v),
      };
    }
    nx -= a * c + b * s;
    nz -= b * c - a * s;
  }
  const distance = Math.hypot(nx, nz);
  if (distance > width + 1e-6) return null;
  if (!distance) {
    const speed = Math.hypot(vx, vz);
    return { nx: speed ? vx / speed : 1, nz: speed ? vz / speed : 0, overlap: width };
  }
  return { nx: nx / distance, nz: nz / distance, overlap: Math.max(0, width - distance) };
}

// The mug flares out above its foot. At the top of a flat cube, test
// the actual rotated square against that circular section of ceramic.
// For a pearl, the widest contact is a little above its equator.
function clearCeramic(p, cup) {
  if (!cup || p.falling || p.cropped) return;
  const half = p.size / 2;
  const y = p.y - cup.bottom;
  if (y + half <= 0 || y - half >= cup.radius) return;
  const dx = p.x - cup.x,
    dz = p.z - cup.z;
  if (dx * dx + dz * dz > (cup.radius + p.size) ** 2) return;
  let radius = cup.radiusAt(y + half);
  if (p.pearl) {
    // Compare horizontal sections of the sphere, including the circle
    // cut by the foot as a lifted mug comes back down.
    const low = Math.max(0, -y / half);
    let reach = 0;
    for (let i = 0; i <= 5; i++) {
      const t = low + (i * (1 - low)) / 5;
      reach = Math.max(reach, cup.radiusAt(y + half * t) + half * Math.sqrt(Math.max(0, 1 - t * t)));
    }
    radius = reach - half;
  }
  const hit = sphereContact(cup.x, p.y, cup.z, radius, p, -p.vx, -p.vz);
  if (!hit || hit.overlap < 1e-6) return;
  const { nx, nz, overlap } = hit;
  p.x += nx * overlap;
  p.z += nz * overlap;
  // Let a glancing strike slide along the glaze. Only the inward part
  // rebounds, more weakly for wet tapioca than for a hard cube.
  const inward = Math.min(0, p.vx * nx + p.vz * nz);
  const impulse = -(p.pearl ? 1.1 : 1.24) * inward;
  p.vx += impulse * nx;
  p.vz += impulse * nz;
  return true;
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
  if (a.pearl || b.pearl) {
    if (!a.pearl) return separate(b, a);
    const contact = sphereContact(a.x, a.y, a.z, a.size / 2, b, a.vx - b.vx, a.vz - b.vz);
    if (!contact || contact.overlap < 1e-6) return false;
    return separateAlong(a, b, contact.nx, contact.nz, contact.overlap);
  }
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
  return separateAlong(a, b, nx, nz, overlap);
}

function separateAlong(a, b, nx, nz, overlap) {
  const wa = b.mass / (a.mass + b.mass),
    wb = 1 - wa;
  a.x -= overlap * wa * nx;
  a.z -= overlap * wa * nz;
  b.x += overlap * wb * nx;
  b.z += overlap * wb * nz;
  const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
  if (closing > 0) {
    const impulse = (a.pearl || b.pearl ? 1.1 : 1.24) * closing;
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
  let cup = null;
  let pearls = null;
  let released = 0,
    melted = 0,
    lost = 0,
    fallen = 0,
    impacts = 0,
    serial = 0;

  function release({ x, y, z, vx = 0, vy = 0, vz = 0, size, pearl = false }) {
    if (!(size > 0) || ![x, y, z, vx, vy, vz, size].every(Number.isFinite)) return false;
    // Treat the pearls as water-density spheres for inertia only. They
    // have no meltwater and never enter the liquid budget.
    const mass = (pearl ? Math.PI / 6 : density) * size ** 3;
    if (!Number.isFinite(mass) || mass <= 0) return false;
    const water = pearl ? 0 : mass;
    if (pearl) {
      pearls ??= { released: 0, fallen: 0, lost: 0, impacts: 0 };
      pearls.released++;
    }
    const ry = exitYaw(serial++);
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
      pearl,
      mass,
      water,
      rest: 0,
      lifetime: clamp(size * 15, 120, 240),
    });
    released += water;
    return true;
  }

  // Resolve overlap and exchange normal momentum. The shell is hollow,
  // with roughly half the density of water. Its effective mass does not
  // shrink when sampling a narrower patch of contact. A grazing blow spends
  // some of its impulse spinning a cube and leaves tangential motion intact.
  function strike(x, z, radius, vx, vz, reaction, hop = 0) {
    if (reaction) reaction.x = reaction.z = reaction.vx = reaction.vz = 0;
    if (!(radius > 0) || ![x, z, radius, vx, vz, hop].every(Number.isFinite)) return false;
    const speed = Math.hypot(vx, vz);
    if (speed > 650) {
      vx *= 650 / speed;
      vz *= 650 / speed;
    }
    const mass = 2 * Math.max(17, radius) ** 3;
    const y = radius + Math.max(0, hop);
    let struck = false;
    for (const p of pieces) {
      if (!p.grounded) continue;
      const contact = sphereContact(x, y, z, radius, p, vx, vz);
      if (!contact) {
        p.touching = false;
        continue;
      }
      const { nx, nz, overlap } = contact;
      const lever = p.pearl ? 0 : (p.x - x) * nz - (p.z - z) * nx;
      const ratio = p.mass / mass;
      const shift = overlap / (1 + ratio);
      p.x += shift * nx;
      p.z += shift * nz;
      x -= shift * ratio * nx;
      z -= shift * ratio * nz;
      if (reaction) {
        reaction.x -= shift * ratio * nx;
        reaction.z -= shift * ratio * nz;
      }
      if (overlap) p.settled = false;
      const closing = (vx - p.vx) * nx + (vz - p.vz) * nz - p.spin * lever;
      if (closing > 0) {
        // I = mass * side^2 / 6 about the cube's vertical axis.
        const twist = (6 * lever) / (p.size * p.size);
        const bounce = p.touching ? 0 : p.pearl ? 0.1 : 0.22;
        const delta = (closing * (1 + bounce)) / (1 + ratio + twist * lever);
        p.vx += delta * nx;
        p.vz += delta * nz;
        p.spin = clamp(p.spin + delta * twist, -28, 28);
        p.settled = false;
        vx -= delta * ratio * nx;
        vz -= delta * ratio * nz;
        if (reaction) {
          reaction.vx -= delta * ratio * nx;
          reaction.vz -= delta * ratio * nz;
        }
        if (!p.touching) {
          struck = p.touching = true;
          if (p.pearl) pearls.impacts++;
          else impacts++;
        }
      }
      // If the foot pushed this piece back into Duh, only the shell has
      // room to give. Resolve the remaining depth without a second hit.
      if (clearCeramic(p, cup) && reaction) {
        const pin = sphereContact(x, y, z, radius, p, vx, vz);
        if (!pin?.overlap) continue;
        x -= pin.nx * pin.overlap;
        z -= pin.nz * pin.overlap;
        reaction.x -= pin.nx * pin.overlap;
        reaction.z -= pin.nz * pin.overlap;
      }
    }
    return struck;
  }

  function endContact() {
    for (const p of pieces) p.touching = false;
  }

  function resolve(spill) {
    function borders() {
      for (const p of pieces) {
        clearCeramic(p, cup);
        confine(p, spill);
      }
    }
    for (let pass = 0; pass < 5; pass++) {
      borders();
      let overlap = false;
      for (let i = 0; i < pieces.length; i++)
        for (let j = 0; j < i; j++) {
          if (separate(pieces[i], pieces[j])) overlap = true;
        }
      if (!overlap) break;
      if (pass === 4) borders();
    }
    for (let i = pieces.length - 1; i >= 0; i--) {
      const p = pieces[i];
      if (p.cropped || (p.falling && p.y < -drop)) {
        if (p.pearl) {
          pearls.lost++;
          if (p.falling) pearls.fallen++;
        } else {
          lost += p.water;
          if (p.falling) fallen++;
        }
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
      if (!p.settled || p.pearl) continue;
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
      p.mass = p.water = water;
      p.y = size / 2;
      if (!size) pieces.splice(i, 1);
    }
  }

  return {
    pieces,
    release,
    strike,
    endContact,
    setCup(next, spill) {
      cup = next;
      if (!cup) return false;
      // A descending mug can reach a piece after the simulation has
      // gone to sleep. Recheck its neighbours without ticking the clock.
      for (const p of pieces) {
        if (clearCeramic(p, cup)) {
          resolve(spill);
          return true;
        }
      }
      return false;
    },
    step,
    get moving() {
      return moving();
    },
    get remaining() {
      return pieces.length > 0;
    },
    get melting() {
      return pieces.some((p) => !p.pearl && !p.falling);
    },
    reset() {
      cup = null;
      pieces.length = 0;
      pearls = null;
      released = melted = lost = fallen = impacts = serial = 0;
    },
    measure() {
      return {
        count: pieces.length - (pearls ? pearls.released - pearls.lost : 0),
        released,
        remaining: pieces.reduce((sum, p) => sum + p.water, 0),
        melted,
        lost,
        fallen,
        falling: pieces.filter((p) => !p.pearl && p.falling).length,
        ...(pearls
          ? { pearls: { ...pearls, count: pearls.released - pearls.lost, falling: pieces.filter((p) => p.pearl && p.falling).length } }
          : {}),
        impacts,
        moving: moving(),
      };
    },
  };
}
