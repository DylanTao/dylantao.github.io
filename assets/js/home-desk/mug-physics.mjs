// The coffee in the mug on the homepage desk: how much there is at each hour, how much a tilted mug can
// hold, how its surface sloshes, and how the mug follows a hand. No rendering here (see mug.mjs), so
// the numbers can be tested.
//
// Lengths are metres and angles radians unless a name says otherwise. The mug is treated as a
// cylinder inside: a big, round mug, 44 mm inner radius and 74 mm deep (mug.mjs draws these proportions).

export const CUP = Object.freeze({ radius: 0.044, depth: 0.074 });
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

// Volume under a tilted plane inside the cylinder, as a fraction of the full mug. The plane is
// height(x) = centre + x * slope in the mug's own frame, x running toward the pouring lip, clamped
// between the floor and the rim.
const SLICES = 40;
function volumeUnder(centre, slope, cup = CUP) {
  const { radius: r, depth: h } = cup;
  // Normalised by the same sum over the full mug, so an upright full mug is exactly 1.
  let sum = 0,
    full = 0;
  for (let i = 0; i < SLICES; i++) {
    const x = -r + ((i + 0.5) * 2 * r) / SLICES,
      chord = Math.sqrt(r * r - x * x);
    sum += clamp(centre + x * slope, 0, h) * chord;
    full += h * chord;
  }
  return sum / full;
}

// The most a mug tilted by `tilt` from upright can hold: the surface passes through the lowest
// point of the rim. Past horizontal it holds nothing.
export function retained(tilt, cup = CUP) {
  const angle = Math.abs(tilt);
  if (angle >= Math.PI / 2 - 1e-4) return 0;
  const slope = Math.tan(angle);
  return volumeUnder(cup.depth - cup.radius * slope, slope, cup);
}

// Where the surface sits for a given volume and tilt: its height on the mug's axis (bisection).
export function surfaceCentre(volume, tilt, cup = CUP) {
  const slope = Math.tan(Math.min(Math.abs(tilt), Math.PI / 2 - 0.02));
  let lo = -cup.radius * slope - 1e-4,
    hi = cup.depth + cup.radius * slope + 1e-4;
  const target = clamp(volume, 0, 1);
  for (let i = 0; i < 26; i++) {
    const mid = (lo + hi) / 2;
    if (volumeUnder(mid, slope, cup) < target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

// First sloshing mode of liquid in an upright cylinder (Lamb): omega^2 = (g * 1.841 / R) * tanh(1.841 * h / R).
// About 3.2 Hz for this mug when full, which is why a walk with a full cup spills.
export function sloshFrequency(fill, cup = CUP) {
  const depth = Math.max(0.004, clamp(fill, 0, 1) * cup.depth);
  return Math.sqrt(((GRAVITY * 1.841) / cup.radius) * Math.tanh((1.841 * depth) / cup.radius));
}

// The liquid: a volume and a surface that leans. `lean` is the surface's slope in the world's two
// horizontal directions relative to level, driven like a pendulum by the mug's sideways acceleration.
export function createCoffee(fill = 0.5) {
  return { volume: clamp(fill, 0, 1), lean: [0, 0], rate: [0, 0], spilled: 0 };
}

// Advances the coffee by dt. `accel` is the mug's horizontal acceleration (m/s^2, world x and z);
// `axis` is the mug's up direction in the world (unit vector). Returns what left the mug this step:
// { volume, direction: [x, z] } with the direction it pours toward, or null.
export function stepCoffee(coffee, { accel = [0, 0], axis = [0, 1, 0], dt }, cup = CUP) {
  const step = clamp(dt, 0, 1 / 30);
  const omega = sloshFrequency(coffee.volume, cup),
    damping = 2 * 0.085 * omega;
  for (let k = 0; k < 2; k++) {
    // A surface stays level under gravity; pushing the mug one way leans the surface the other.
    const force = -omega * omega * coffee.lean[k] - damping * coffee.rate[k] - (accel[k] / GRAVITY) * omega * omega;
    coffee.rate[k] += force * step;
    coffee.lean[k] = clamp(coffee.lean[k] + coffee.rate[k] * step, -1.2, 1.2);
  }
  // The surface against the mug: the mug's own tilt plus the slosh, as a slope along each horizontal direction.
  const up = Math.max(1e-3, axis[1]);
  const slopeX = axis[0] / up + coffee.lean[0],
    slopeZ = axis[2] / up + coffee.lean[1];
  const upsideDown = axis[1] <= 0.02;
  const tilt = upsideDown ? Math.PI / 2 : Math.atan(Math.hypot(slopeX, slopeZ));
  const holds = retained(tilt, cup);
  let poured = null;
  if (coffee.volume > holds + 1e-5) {
    // It runs out over the lip quickly but not at once, faster the more it overflows: a full mug
    // turned over takes most of a second to empty.
    const excess = coffee.volume - holds,
      out = Math.min(excess, Math.max(excess * 4.6 * step, 0.28 * step));
    coffee.volume -= out;
    coffee.spilled += out;
    const length = Math.hypot(slopeX, slopeZ) || 1;
    poured = { volume: out, direction: [slopeX / length, slopeZ / length] };
  }
  return { tilt, slope: [slopeX, slopeZ], poured };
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
