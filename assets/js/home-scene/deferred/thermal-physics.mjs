// The thermal look's physics that needs no GPU: how things cool, how a lamp's body lags its
// switch, what the routine left warm in the last half hour, which sources matter to this view,
// and how the camera's level and span follow the picture. THERMAL-FIELD.md is the account.

// A contact print, `seconds` after the body left, as a share of its warmth at that moment. The
// surface layer gives its heat to the room quickly while the warmth that soaked deeper comes
// back out slowly: two time constants, the second five times the first. Fast at first, then slow.
export function printCooling(seconds, hold) {
  const t = Math.max(0, seconds) / Math.max(hold, 1e-3);
  return 0.6 * Math.exp(-t) + 0.4 * Math.exp(-t / 5);
}

// How warm a print starts: it builds while the body sits there, quickly at first.
export function printCharge(seconds, build = 300) {
  return 1 - Math.exp(-Math.max(0, seconds) / build);
}

// A first-order body (a lamp's fitting, a hob's grate) driven by a level that was constant over
// each whole minute: `levels[0]` is the minute now (only `fraction` of it has passed), `levels[1]`
// the minute before, and so on. Exact for a piecewise-constant input, and the same answer
// whether or not the visitor watched it happen. Older history than the list is taken as cold.
export function laggedLevel(levels, tauMinutes, fraction = 1) {
  const tau = Math.max(tauMinutes, 1e-3);
  let value = 0,
    age = 0;
  for (let i = 0; i < levels.length; i++) {
    const span = i === 0 ? Math.max(0, Math.min(1, fraction)) : 1;
    // The share of the response still held from an input that ran from `age` to `age + span`
    // minutes ago: e^(-age/tau) - e^(-(age+span)/tau).
    value += (Number(levels[i]) || 0) * (Math.exp(-age / tau) - Math.exp(-(age + span) / tau));
    age += span;
  }
  return value;
}

// Contiguous stretches of one activity in a history list ordered from now backwards:
// [{ id, from, to }] in minutes ago (from > to), newest first. `to` 0 means it is still going on.
export function stays(history) {
  const out = [];
  history.forEach((entry, i) => {
    const last = out.at(-1);
    if (last && last.key === entry.key) last.from = i + 1;
    else out.push({ ...entry, from: i + 1, to: i });
  });
  return out;
}

// How each activity rests on the house: a seat, a bed, the water, or on its feet.
export const CONTACT = Object.freeze({
  typing: "sit",
  reading: "sit",
  eat: "sit",
  drink: "sit",
  lounge: "sit",
  sleep: "lie",
  soak: "water",
  workout: "stand",
  idle: "stand",
});

// The prints the routine has left: one for each stay of the last `window` minutes that rested on
// something (seat or bed), with its age in seconds since he got up (0 while he is still there)
// and its charge (how long he sat, through printCharge), and wet footprints after a bath.
// `place(stay)` returns { position, kind } for a stay's contact point, or null.
export function routineMarks(stayList, place, { fraction = 0, window = 30 } = {}) {
  const marks = [];
  for (const stay of stayList) {
    const contact = CONTACT[stay.clip] || "stand";
    const where = place(stay, contact);
    if (!where) continue;
    const sat = (stay.from - stay.to) * 60;
    const age = stay.to === 0 ? 0 : (stay.to - 1 + fraction) * 60;
    if (stay.to > window) continue;
    if (contact === "sit" || contact === "lie")
      marks.push({ id: `${stay.id}@${stay.room}`, kind: contact, age, charge: printCharge(sat, contact === "lie" ? 900 : 300), ...where });
    else if (contact === "water" && stay.to > 0) marks.push({ id: `${stay.id}@${stay.room}`, kind: "wet", age, charge: 1, ...where });
  }
  return marks;
}

// Bare feet along a walked path. `points` is a polyline with cumulative `distances`; the walk
// began `startSeconds` ago at `speed`. Each print alternates feet, a stride apart; its age is
// how long ago that foot lifted. Only those younger than `maxAge` are kept, newest first.
export function footprints(points, distances, startSeconds, { speed = 1.1, stride = 0.62, side = 0.1, maxAge = 180, wet = false, limit = 24 } = {}) {
  const prints = [];
  const length = distances.at(-1) || 0;
  for (let d = stride / 2, foot = 0; d < length; d += stride, foot++) {
    const age = startSeconds - d / speed;
    if (age < 0) break;
    if (age > maxAge) continue;
    let i = distances.findIndex((value) => value >= d);
    if (i < 1) i = 1;
    const a = points[i - 1],
      b = points[i];
    const t = (d - distances[i - 1]) / Math.max(distances[i] - distances[i - 1], 1e-6);
    const dx = b[0] - a[0],
      dz = b[2] - a[2],
      run = Math.hypot(dx, dz) || 1;
    const offset = (foot % 2 ? 1 : -1) * side;
    prints.push({
      position: [a[0] + dx * t + (-dz / run) * offset, a[1] + (b[1] - a[1]) * t, a[2] + dz * t + (dx / run) * offset],
      age,
      kind: wet ? "wet" : "foot",
    });
  }
  return prints.sort((p, q) => p.age - q.age).slice(0, limit);
}

// Which sources this view gets: by how strongly each could change a pixel the camera sees. A
// source's reach grows with its radius and power; behind the camera it counts for less.
export function rankSources(sources, eye, forward, count) {
  const scored = [];
  for (const source of sources) {
    const power = Math.abs(source.power);
    if (power < 0.05) continue;
    const c = source.centre;
    const dx = c[0] - eye[0],
      dy = c[1] - eye[1],
      dz = c[2] - eye[2];
    const d2 = dx * dx + dy * dy + dz * dz;
    const reach = source.radius + 1.5;
    const ahead = forward ? (dx * forward[0] + dy * forward[1] + dz * forward[2]) / Math.sqrt(d2 + 1e-6) : 1;
    const score = ((power * reach * reach) / (d2 + reach * reach)) * (ahead > -0.2 ? 1 : 0.25);
    scored.push([score, source]);
  }
  scored.sort((a, b) => b[0] - a[0]);
  return scored.slice(0, count).map(([, source]) => source);
}

// The order in which sources get their sight maps: first those the view ranks (nearest and
// strongest), then every other source that needs one, nearest first, so that a lamp which comes on
// later already has its map.
export function sightOrder(ranked, all, eye) {
  const order = ranked.filter((source) => source.sight);
  const queued = new Set(order);
  const away = (source) => (source.centre[0] - eye[0]) ** 2 + (source.centre[1] - eye[1]) ** 2 + (source.centre[2] - eye[2]) ** 2;
  const rest = all.filter((source) => source.sight && !queued.has(source)).sort((a, b) => away(a) - away(b));
  return order.concat(rest);
}

// The sources the field draws: the ranking's first `count` that can be drawn now. A source that
// needs a sight map and has none yet is left out, because without one its heat would pass through
// walls.
export function drawable(ranked, hasSight, count) {
  const out = [];
  for (const source of ranked) {
    if (out.length >= count) break;
    if (!source.sight || hasSight(source)) out.push(source);
  }
  return out;
}

// A source joins the field when its sight map is ready, eased in over `duration` seconds.
export function joinWeight(age, duration = 0.3) {
  if (!(age < duration)) return 1;
  const t = Math.max(0, age / duration);
  return t * t * (3 - 2 * t);
}

// Prints by how much they still show from here.
export function rankMarks(marks, eye, count) {
  return marks
    .map((mark) => {
      const p = mark.position;
      const d2 = (p[0] - eye[0]) ** 2 + (p[1] - eye[1]) ** 2 + (p[2] - eye[2]) ** 2;
      return [(Math.abs(mark.peak) * printCooling(mark.age, mark.hold || 60)) / (1 + d2 / 25), mark];
    })
    .filter(([score]) => score > 0.01)
    .sort((a, b) => b[0] - a[0])
    .slice(0, count)
    .map(([, mark]) => mark);
}

// The percentile of a list of numbers (not sorted in place).
export function percentile(values, share) {
  if (!values.length) return NaN;
  const sorted = Float32Array.from(values).sort();
  const at = Math.max(0, Math.min(sorted.length - 1, (sorted.length - 1) * share));
  const low = Math.floor(at);
  return sorted[low] + (sorted[Math.min(low + 1, sorted.length - 1)] - sorted[low]) * (at - low);
}

// The camera's automatic level and span. Like an instrument's, they come from the picture: the
// cool end is the 2nd percentile and the warm end the 92nd, so the hottest things (a fire, a
// lamp's bulb) clip to the top of the scale instead of flattening the room. The span never falls
// below `minimum` (a uniform wall would otherwise show its noise). Both ends ease toward their
// readings with one time constant and ignore changes smaller than `deadband`, so a figure walking
// through the frame does not make the scale breathe. `still` sets them at once.
export function createThermalSpan({ minimum = 6, tau = 0.3, deadband = 0.12, low = 0.02, high = 0.92, start = [0, 90] } = {}) {
  let cool = start[0],
    warm = start[1],
    target = null;
  return {
    read(temperatures) {
      const finite = temperatures.filter(Number.isFinite);
      if (finite.length < 8) return false;
      let a = percentile(finite, low),
        b = percentile(finite, high);
      if (b - a < minimum) {
        const middle = (a + b) / 2;
        a = middle - minimum / 2;
        b = middle + minimum / 2;
      }
      // A little room at the cool end, so the coldest pixels are not all one ink.
      const pad = 0.04 * (b - a);
      target = [a - pad, b + pad * 0.5];
      return true;
    },
    step(seconds, still = false) {
      if (!target) return false;
      if (still) {
        [cool, warm] = target;
        return true;
      }
      const k = 1 - Math.exp(-Math.max(seconds, 0) / tau);
      const before = [cool, warm];
      if (Math.abs(target[0] - cool) > deadband) cool += (target[0] - cool) * k;
      if (Math.abs(target[1] - warm) > deadband) warm += (target[1] - warm) * k;
      return before[0] !== cool || before[1] !== warm;
    },
    get level() {
      return cool;
    },
    get span() {
      return warm - cool;
    },
    get target() {
      return target ? [...target] : null;
    },
  };
}

// Octahedral directions for a source's sight map: `side` x `side` cells, cell (i, j) to a unit
// vector and back. The shader's thermalOct is the same mapping (y up).
export function octToDirection(u, v) {
  let x = u * 2 - 1,
    z = v * 2 - 1;
  const y = 1 - Math.abs(x) - Math.abs(z);
  if (y < 0) {
    const ox = x;
    x = (1 - Math.abs(z)) * (ox >= 0 ? 1 : -1);
    z = (1 - Math.abs(ox)) * (z >= 0 ? 1 : -1);
  }
  const length = Math.hypot(x, y, z) || 1;
  return [x / length, y / length, z / length];
}
export function directionToOct([x, y, z]) {
  const sum = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
  let u = x / sum,
    v = z / sum;
  if (y < 0) {
    const ou = u;
    u = (1 - Math.abs(v)) * (ou >= 0 ? 1 : -1);
    v = (1 - Math.abs(ou)) * (v >= 0 ? 1 : -1);
  }
  return [u * 0.5 + 0.5, v * 0.5 + 0.5];
}
