// The coffee in the mug on the homepage desk: how much there is at each hour, how much a tilted mug can
// hold, how its surface sloshes, and how the mug follows a hand. No rendering here (see mug.mjs), so
// the numbers can be tested.
//
// Lengths are metres and angles radians unless a name says otherwise. The mug is Sirui's own: a squat
// barrel, widest at mid-height, closing in to a thick rolled lip and to a narrow foot (measured from
// his photo of it, December 7, 2026). mug.mjs draws it from FORM; the coffee is held by the same
// inside wall.

// The form in units of the widest outer radius (5 cm), heights from the desk. `outer` is the measured
// silhouette from the foot to just under the lip; the lip is a roll of radius `lip.thick` round
// (lip.r, lip.y), so its crown, where coffee leaves, is lip.thick higher. `inner` is the inside wall
// from the floor up into the roll.
export const FORM = Object.freeze({
  metres: 0.05,
  outer: [
    [0.05, 0.625],
    [0.09, 0.677],
    [0.18, 0.777],
    [0.36, 0.895],
    [0.54, 0.954],
    [0.72, 0.987],
    [0.9, 1],
    [1.08, 0.989],
    [1.26, 0.956],
    [1.44, 0.895],
    [1.62, 0.796],
    [1.7, 0.742],
  ],
  lip: Object.freeze({ r: 0.7, y: 1.76, thick: 0.04 }),
  floor: 0.2,
  inner: [
    [0.2, 0.62],
    [0.212, 0.7],
    [0.25, 0.765],
    [0.36, 0.82],
    [0.54, 0.879],
    [0.72, 0.912],
    [0.9, 0.925],
    [1.08, 0.914],
    [1.26, 0.881],
    [1.44, 0.82],
    [1.62, 0.721],
    [1.7, 0.669],
    [1.76, 0.66],
  ],
});
const TOP = FORM.lip.y + FORM.lip.thick;
// The coffee's container in metres: `radius` is the lip's crown (where it pours), `belly` the widest
// inside, `depth` from the floor to the crown, and `wall` the inside radius by height above the floor.
export const CUP = Object.freeze({
  radius: FORM.lip.r * FORM.metres,
  belly: Math.max(...FORM.inner.map(([, r]) => r)) * FORM.metres,
  depth: (TOP - FORM.floor) * FORM.metres,
  wall: Object.freeze([...FORM.inner, [TOP, FORM.lip.r]].map(([y, r]) => [(y - FORM.floor) * FORM.metres, r * FORM.metres])),
});
const GRAVITY = 9.81;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Fill by minute of the day, as a fraction of the mug's depth. A cup poured at half past seven, drunk
// through the morning, a second one after lunch, the dregs by evening, washed up at night.
const POURS = [
  [0, 0],
  [390, 0],
  [450, 0.9],
  [690, 0.52],
  [800, 0.44],
  [845, 0.86],
  [1080, 0.24],
  [1200, 0.07],
  [1320, 0],
  [1440, 0],
];

export function coffeeLevel(minute) {
  const m = (((Number(minute) || 0) % 1440) + 1440) % 1440;
  for (let i = 1; i < POURS.length; i++) {
    const [m0, v0] = POURS[i - 1],
      [m1, v1] = POURS[i];
    if (m <= m1) return v0 + ((v1 - v0) * (m - m0)) / (m1 - m0 || 1);
  }
  return 0;
}

// The inside radius at a height above the floor (straight lines between the wall's points).
export function wallRadius(height, cup = CUP) {
  const wall = cup.wall;
  if (!wall) return cup.radius;
  if (height <= wall[0][0]) return wall[0][1];
  for (let i = 1; i < wall.length; i++) {
    const [y0, r0] = wall[i - 1],
      [y1, r1] = wall[i];
    if (height <= y1) return r0 + ((r1 - r0) * (height - y0)) / (y1 - y0 || 1);
  }
  return wall[wall.length - 1][1];
}

// Volume under a tilted plane inside the mug, as a fraction of the full mug. The plane is
// height(x) = centre + x * slope in the mug's own frame, x running toward the pouring lip; the mug is
// cut into level slices, and in each the coffee is the part of the circle past where the plane crosses.
const SLICES = 64;
const segment = (r, x0) => (x0 <= -r ? Math.PI * r * r : x0 >= r ? 0 : r * r * Math.acos(x0 / r) - x0 * Math.sqrt(r * r - x0 * x0));
// Work in distances along the surface normal. The axial intercept of the
// plane can be metres outside the cup when it is nearly on its side.
const slices = Array.from({ length: SLICES }, (_, i) => wallRadius(((i + 0.5) * CUP.depth) / SLICES));
function volumeAt(distance, up, across, cup) {
  const dy = cup.depth / SLICES;
  let sum = 0,
    full = 0;
  // As the last sliver of tilt disappears, interpolate through the slice
  // intersected by the level surface instead of snapping a whole row.
  const level = clamp(1 - (across * (cup.belly || cup.radius)) / dy, 0, 1);
  for (let i = 0; i < SLICES; i++) {
    const y = (i + 0.5) * dy,
      r = cup === CUP ? slices[i] : wallRadius(y, cup);
    const area = Math.PI * r * r,
      gap = distance - y * up;
    if (level > 0) sum += level * area * clamp(gap / dy + 0.5, 0, 1);
    if (level < 1) sum += (1 - level) * segment(r, -gap / across);
    full += area;
  }
  return sum / full;
}
export function volumeBelow(centre, slope, cup = CUP) {
  return volumeAt(centre, 1, Math.abs(slope), cup);
}

// The signed distance from the floor centre to the free surface. Unlike
// height on the axis, this remains finite even through a horizontal pour.
export function surfaceDistance(volume, tilt, cup = CUP) {
  const up = Math.cos(tilt),
    across = Math.abs(Math.sin(tilt));
  const span = (cup.belly || cup.radius) * across;
  let lo = Math.min(0, up * cup.depth) - span,
    hi = Math.max(0, up * cup.depth) + span;
  const target = clamp(volume, 0, 1);
  for (let i = 0; i < 22; i++) {
    const mid = (lo + hi) / 2;
    if (volumeAt(mid, up, across, cup) < target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

// The most a mug tilted by `tilt` from upright can hold: the surface passes through the lowest
// point of the lip's crown. Past horizontal it holds nothing.
export function retained(tilt, cup = CUP) {
  const angle = Math.abs(tilt);
  if (angle >= Math.PI / 2 - 1e-4) return 0;
  const up = Math.cos(angle),
    across = Math.sin(angle);
  return volumeAt(cup.depth * up - cup.radius * across, up, across, cup);
}

// Height on the axis, for upright tide marks and callers measuring the fill.
export function surfaceCentre(volume, tilt, cup = CUP) {
  const angle = Math.min(Math.abs(tilt), Math.PI / 2 - 0.02);
  return surfaceDistance(volume, angle, cup) / Math.cos(angle);
}

// First sloshing mode of liquid in an upright cylinder (Lamb): omega^2 = (g * 1.841 / R) * tanh(1.841 * h / R).
// Taken at the belly's radius: about 3.1 Hz for this mug when full, which is why a walk with a full cup spills.
export function sloshFrequency(fill, cup = CUP) {
  const depth = Math.max(0.004, clamp(fill, 0, 1) * cup.depth),
    r = cup.belly || cup.radius;
  return Math.sqrt(((GRAVITY * 1.841) / r) * Math.tanh((1.841 * depth) / r));
}

// The liquid: a volume and a surface that leans. `lean` is the surface's slope in the world's two
// horizontal directions relative to level, driven like a pendulum by the mug's sideways acceleration.
export function createCoffee(fill = 0.5) {
  return { volume: clamp(fill, 0, 1), lean: [0, 0], rate: [0, 0], drive: [0, 0], spilled: 0 };
}

// Both the capacity and the drawn surface use the angle between the cup
// and the liquid. Project downhill onto the rim for the point of release,
// and the cup axis onto the liquid for the horizontal direction of travel.
// These vectors differ once the mug rolls and tips at the same time.
export function liquidFrame(axis, lean) {
  const size = Math.hypot(...axis) || 1,
    x = axis[0] / size,
    y = axis[1] / size,
    z = axis[2] / size;
  const length = Math.hypot(lean[0], 1, lean[1]);
  const nx = -lean[0] / length,
    ny = 1 / length,
    nz = -lean[1] / length;
  const up = clamp(x * nx + y * ny + z * nz, -1, 1);
  const rx = x * up - nx,
    ry = y * up - ny,
    rz = z * up - nz,
    across = Math.hypot(rx, ry, rz);
  const dx = x - nx * up,
    dz = z - nz * up,
    forward = Math.hypot(dx, dz);
  return {
    normal: [nx, ny, nz],
    // Parallel transport of world X along the shortest arc from up.
    tangent: [1 - (nx * nx) / (1 + ny), -nx, (-nx * nz) / (1 + ny)],
    tilt: Math.atan2(across, up),
    rim: across > 1e-8 ? [rx / across, ry / across, rz / across] : [1, 0, 0],
    direction: forward > 1e-8 ? [dx / forward, dz / forward] : [0, 0],
  };
}

// A sharp reversal of the pointer is not an instantaneous change in the
// whole column of liquid. Filter the forcing, then let the free surface
// ring down. The grip, travel limit and damping are artistic parameters.
function slosh(coffee, accel, vertical, viscosity, step, cup) {
  const { lean, rate, drive } = coffee;
  const gravity = 1 + 0.45 * Math.tanh(vertical / (GRAVITY * 0.45));
  const omega = sloshFrequency(coffee.volume, cup) * Math.sqrt(gravity);
  const damping = 2 * omega * (0.125 + 0.085 * Math.max(0, viscosity - 1));
  const push = Math.hypot(...accel) / (GRAVITY * gravity);
  const scale = (-0.82 * Math.tanh(push / 0.82)) / (Math.hypot(...accel) || 1);
  const response = -Math.expm1(-step / 0.032);
  for (let k = 0; k < 2; k++) {
    drive[k] += (accel[k] * scale - drive[k]) * response;
    rate[k] += (omega * omega * (drive[k] - lean[k]) - damping * rate[k]) * step;
    lean[k] += rate[k] * step;
  }
  // One circular bound, independent of the direction of the shake. Shed
  // only the outgoing speed so a reversal can immediately travel back.
  const slope = Math.hypot(...lean);
  if (slope > 0.83) {
    const outward = Math.max(0, (lean[0] * rate[0] + lean[1] * rate[1]) / (slope * slope));
    for (let k = 0; k < 2; k++) {
      rate[k] -= lean[k] * outward;
      lean[k] *= 0.83 / slope;
    }
  }
}

// Acceleration is in world metres per second squared, horizontal x and z,
// plus optional vertical lift. Resolve the same short kicks on slower frames.
export function stepCoffee(coffee, { accel = [0, 0], vertical = 0, axis = [0, 1, 0], dt, viscosity = 1 }, cup = CUP) {
  const duration = clamp(dt, 0, 1 / 30);
  const count = Math.max(1, Math.ceil(duration * 120)),
    step = duration / count;
  let frame,
    amount = 0;
  for (let i = 0; i < count; i++) {
    slosh(coffee, accel, vertical, viscosity, step, cup);
    frame = liquidFrame(axis, coffee.lean);
    const holds = retained(frame.tilt, cup);
    if (coffee.volume > holds + 1e-5) {
      // It runs out over the lip quickly but not at once, faster the more it overflows: a full mug
      // turned over takes most of a second to empty.
      // Integrate the fast exponential drain up to the slower, constant tail,
      // even when a frame crosses the join. At the lip inertia still dominates
      // so viscosity has less influence than on the desk's thin film.
      const excess = coffee.volume - holds,
        elapsed = step / Math.pow(viscosity, 0.25),
        join = 0.28 / 4.6,
        fast = -excess * Math.expm1(-4.6 * elapsed),
        out =
          excess <= join
            ? Math.min(excess, 0.28 * elapsed)
            : excess - fast >= join
              ? fast
              : Math.min(excess, excess - join + 0.28 * (elapsed - Math.log(excess / join) / 4.6));
      coffee.volume -= out;
      coffee.spilled += out;
      amount += out;
    }
  }
  const poured = amount > 0 ? { volume: amount, direction: frame.direction, rim: frame.rim } : null;
  return { tilt: frame.tilt, poured };
}

// A value that follows its target like a mass on a critically damped spring (semi-implicit Euler).
export function follow(state, target, stiffness, dt, damping = 1) {
  const step = clamp(dt, 0, 1 / 30);
  const c = 2 * Math.sqrt(stiffness) * damping;
  const acceleration = stiffness * (target - state.value) - c * state.velocity;
  state.velocity += acceleration * step;
  state.value += state.velocity * step;
  return acceleration;
}
