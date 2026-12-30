// Spilled coffee on the homepage desk: a thin film of liquid on a grid laid over the desk, and what it
// leaves behind. No rendering here (mug.mjs draws it), so the numbers can be tested.
//
// Lengths are CSS pixels on the desk plane (about a millimetre each at the mug's size), x to the right,
// z toward the visitor, measured from the point the mug stands on. Volumes are cubic pixels.
//
// The liquid is a shallow-water "virtual pipes" model: every face between two cells carries a flow that
// gravity drives by the difference in height, viscous drag slows (much more in a thin film), and the
// cell's own volume limits, so nothing is created or lost. A dry cell takes liquid only from a
// neighbour standing taller than its own pinning height, which varies a little from cell to cell: the
// contact line stops at a finite, ragged edge instead of thinning to a film over the whole desk.
//
// On paper the film soaks in: the paper takes liquid up to what it can hold, the moisture wicks along
// the fibres a little beyond the liquid, and the coffee's colour goes with it and stays (the stain).
// Liquid on the varnished desk stays beaded and glossy. Everywhere, liquid slowly evaporates; while
// the edge stays pinned the coffee carried to it is left there (a coffee ring). Where the desk ends,
// liquid gathers along the edge until a bead is heavy enough to fall.

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const FILM = Object.freeze({
  // A full mug (coffeeLevel 1) is this much liquid on the desk.
  mug: 56000,
  // Gravity (slowed, as the falling drops are), and drag: a constant part and a viscous part that grows
  // as the film thins (lubrication flow goes as height cubed).
  gravity: 2600,
  drag: 9,
  // How far the desk falls toward the visitor, and to the right, per pixel: no desk is quite level,
  // and this one runs off to the front right, away from the slips' first words.
  slope: 0.02,
  slopeX: 0.003,
  // Near anything that stops the liquid (the turntable, the record's sleeve, the edge of the picture,
  // the lip of the desk) a dry cell needs this much more height before it wets, so the coffee stops in
  // a curved line short of it rather than along it.
  keepOff: 7,
  viscous: 18,
  // A cell counts as wet above this; a dry cell takes liquid only from a neighbour taller than its pin.
  wet: 0.04,
  pin: 3.6,
  pinPaper: 2.3,
  // The contact line lets go and the last of a drying edge vanishes below this.
  dry: 0.1,
  // On the varnished desk a film thinner than this at the edge of the liquid draws back into it.
  recede: 2.6,
  pull: 6,
  // How strongly the moving contact line drags (higher lets the edge advance more freely).
  drag_line: 0.6,
  // How fast standing liquid seeps onto the dry desk beside it after the spread, and for how long (s).
  creep: 0.25,
  creepTime: 20,
  // The extra hold where paper meets the desk.
  ridge: 1.4,
  cardHeight: 0.35,
  // Paper: how much liquid it holds (as a film thickness), how fast it drinks, how far moisture wicks.
  paperHolds: 0.35,
  soak: 0.5,
  wick: 0.8,
  // How much colour a unit of soaked coffee leaves in the paper.
  colour: 1.6,
  // How much more slowly the colour moves through the paper than the water carrying it.
  retard: 0.3,
  // Evaporation (px of film a second) from liquid and from damp paper.
  evaporate: 0.022,
  evaporatePaper: 0.003,
  // Coffee carried to a pinned edge as it dries, and the faint ring left on the varnished desk fading.
  ring: 0.55,
  ringFade: 40,
  // At the desk's lip the liquid runs over at a few low points, gathering into a bead there. A cell
  // there keeps this much; a bead falls at about this volume (some 6 px across).
  hold: 0.6,
  bead: 80,
});

// A seeded random so a spill is the same shape for the same pour.
function seeded(seed) {
  let s = seed >>> 0;
  const stride = 0x6d2b79f5;
  const next = () => {
    s = (s + stride) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  // The stream advances by a constant before each sample. Save a run
  // for later without changing the following samples or the pour seed.
  next.reserve = (count) => {
    const start = s;
    s = (s + Math.imul(stride, count)) >>> 0;
    return seeded(start);
  };
  return next;
}

// Smooth value noise on the grid (two octaves), 0..1, so the pinning and the paper's fibres are
// patchy rather than salt and pepper.
function valueNoise(nx, nz, scale, random, pending) {
  const out = new Float32Array(nx * nz);
  for (const [period, weight] of [
    [scale, 0.65],
    [scale / 2.7, 0.35],
  ]) {
    const gx = Math.ceil(nx / period) + 2,
      gz = Math.ceil(nz / period) + 2,
      lattice = new Float32Array(gx * gz);
    // Visit the two rows at the outlet immediately. The rest of this
    // octave can wait for the falling stream, even for the fine grain.
    const beforeLip = Math.floor((nz - 1) / period) * gx;
    const earlier = random.reserve(beforeLip);
    for (let k = beforeLip; k < lattice.length; k++) lattice[k] = random();

    // Every row has the same horizontal coordinates. Keep the unrounded interpolation
    // weights and the order of the four terms so a seed still gives the same surface.
    const columns = new Int32Array(nx),
      weights = new Float64Array(nx);
    for (let i = 0; i < nx; i++) {
      const fx = i / period,
        x0 = Math.floor(fx),
        tx = fx - x0;
      columns[i] = x0;
      weights[i] = tx * tx * (3 - 2 * tx);
    }
    // The lip row is complete before layout locates the drip sites.
    function fill(first, end) {
      for (let j = first; j < end; j++) {
        const fz = j / period,
          z0 = Math.floor(fz),
          tz = fz - z0,
          sz = tz * tz * (3 - 2 * tz);
        for (let i = 0; i < nx; i++) {
          const k = z0 * gx + columns[i],
            sx = weights[i],
            a = lattice[k],
            b = lattice[k + 1],
            c = lattice[k + gx],
            d = lattice[k + gx + 1];
          out[j * nx + i] += weight * (a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz);
        }
      }
    }
    fill(nz - 1, nz);
    pending.push(() => {
      for (let k = 0; k < beforeLip; k++) lattice[k] = earlier();
      fill(0, nz - 1);
    });
  }
  return out;
}

// Paper slips are rectangles on the desk: {x, z, w, d, angle}, x and z their top-left corner before a
// small turn about their centre (radians).
function slipTest(slip) {
  const halfW = slip.w / 2,
    halfD = slip.d / 2,
    cx = slip.x + halfW,
    cz = slip.z + halfD,
    c = Math.cos(-(slip.angle || 0)),
    s = Math.sin(-(slip.angle || 0));
  return (x, z) => {
    const dx = x - cx,
      dz = z - cz;
    return Math.abs(dx * c - dz * s) <= halfW && Math.abs(dx * s + dz * c) <= halfD;
  };
}

export function insideSlip(slip, x, z) {
  return slipTest(slip)(x, z);
}

// Both passes over the 5 by 5 landing disc use the same squared distances.
// Keep the weights in double precision until the film takes the deposit.
const dropWeight = Array.from({ length: 9 }, (_, distance2) => Math.exp(-distance2 / 2.2));

// bounds: the part of the desk the grid covers. edges: which of its sides are the desk's own edge
// (where coffee drips off); the others are simply where the picture stops, and hold the liquid in.
export function createSpill({
  left = -260,
  right = 170,
  back = -200,
  front = 170,
  cell = 2.8,
  edges = { front: true },
  seed = 0x5eed,
  maxDrops = 14,
  viscosity = 1,
  expectMelt = false,
  slips = [],
  walls = [],
} = {}) {
  // Relative to black coffee. Film resistance scales with viscosity,
  // capillary diffusivity inversely. These are illustrative recipe ratios.
  const mobility = FILM.drag_line / viscosity,
    wick = FILM.wick / viscosity,
    soak = FILM.soak / viscosity;
  const nx = Math.max(8, Math.round((right - left) / cell)),
    nz = Math.max(8, Math.round((front - back) / cell));
  const cx = (right - left) / nx,
    cz = (front - back) / nz,
    area = cx * cz,
    N = nx * nz;
  const h = new Float32Array(N),
    qx = new Float32Array(N),
    qz = new Float32Array(N),
    scale = new Float32Array(N),
    pin = new Float32Array(N),
    paper = new Uint8Array(N),
    solid = new Uint8Array(N),
    damp = new Float32Array(N),
    stain = new Float32Array(N),
    ring = new Float32Array(N);
  // Clear meltwater moves with the film. Only a spill with melting ice
  // allocates the two extra arrays. Height still owns all liquid volume.
  // For an iced pour keep the same solver path from the first step. The
  // first melting chip should not switch every active cell to a new path.
  let water = expectMelt ? new Float32Array(N) : null,
    clearFraction = expectMelt ? new Float32Array(N) : null;
  const random = seeded(seed);
  // Only the outlet row is needed for layout. Prepare each pair of
  // octaves in flight, preserving both Float32 additions.
  const pending = [];
  const patch = valueNoise(nx, nz, 7, random, pending),
    grain = valueNoise(nx, nz, 2.2, random, pending),
    // Lobes three centimetres across: the few broad fronts where the edge holds and where it breaks
    // forward.
    lobe = valueNoise(nx, nz, 11, random, pending),
    // The desk is not flat: a gentle warp, so the way the liquid runs varies from place to place and
    // no edge of the pool lines up with the grid.
    warpX = valueNoise(nx, nz, 16, random, pending),
    warpZ = valueNoise(nx, nz, 16, random, pending);
  let sampled = false,
    primed = 0;
  function prepare(drop, gravity) {
    // One field per frame, coarse octave before fine.
    if (pending.length) {
      for (let i = 0; i < 2 && pending.length; i++) pending.shift()();
      return;
    }
    // No simulation state is advanced here. At most once per layout, predict
    // the first drop's footprint. The solver extends or ignores it on impact.
    if (!drop || box.i1 >= 0 || !(gravity > 0)) return;
    if (sampled) {
      // Give the browser one cold function per spare frame of the fall.
      // Zero time and zero volume leave the field, clock and seed alone.
      // A short fall skips this work entirely. Nothing queues at contact.
      if (primed === 0) flow(0);
      else if (primed === 1) settle(0);
      else if (primed === 2) land(0, 0, 0);
      if (primed < 3) primed++;
      return;
    }
    sampled = true;
    const t = (drop.vy + Math.sqrt(drop.vy ** 2 + 2 * gravity * Math.max(drop.y - 1.5, 0))) / gravity;
    const [i, j] = cellOf(drop.x + drop.vx * t, drop.z + drop.vz * t);
    if (i >= 0 && i < nx && j >= 0 && j < nz) prepareFlow(i - 4, i + 4, j - 4, j + 4);
  }

  // Where the liquid can run over the lip: a few low points along the desk's front, fixed by the seed
  // (each bead hangs from one), and the beads hanging there.
  const lows = [0, 1, 2].map((n) => -25 + n * 48 + (random() - 0.5) * 18);
  let sites = [],
    sinceDrop = 9;
  let deskFade = 1;
  const totals = { poured: 0, soaked: 0, fallen: 0, evaporated: 0, drops: 0 };
  // Only the part of the grid that has anything in it is visited: a box round it, a cell wider.
  const box = { i0: nx, i1: -1, j0: nz, j1: -1 };
  function include(i, j, margin = 1) {
    box.i0 = Math.max(0, Math.min(box.i0, i - margin));
    box.i1 = Math.min(nx - 1, Math.max(box.i1, i + margin));
    box.j0 = Math.max(0, Math.min(box.j0, j - margin));
    box.j1 = Math.min(nz - 1, Math.max(box.j1, j + margin));
  }
  function shrink() {
    let i0 = nx,
      i1 = -1,
      j0 = nz,
      j1 = -1;
    for (let j = box.j0; j <= box.j1; j++)
      for (let i = box.i0; i <= box.i1; i++) {
        const k = j * nx + i;
        if (h[k] > 0 || damp[k] > 0 || (ring[k] > 0 && !paper[k])) {
          if (i < i0) i0 = i;
          if (i > i1) i1 = i;
          if (j < j0) j0 = j;
          if (j > j1) j1 = j;
          // This row is already represented. Only cells beyond the rightmost one seen
          // so far can still enlarge the box.
          if (i < i1) i = i1;
        }
      }
    box.i0 = nx;
    box.i1 = -1;
    box.j0 = nz;
    box.j1 = -1;
    if (i1 >= 0) {
      include(i0, j0);
      include(i1, j1);
    }
  }
  let mode = "asleep",
    calm = 0,
    since = 0,
    last = 0,
    // The thickest film anywhere, kept as the film changes (it sets the flow's time step): the grid is
    // not scanned for it every step.
    deepest = 0;

  function cellOf(x, z) {
    return [Math.floor((x - left) / cx), Math.floor((z - back) / cz)];
  }
  const centreX = (i) => left + (i + 0.5) * cx,
    centreZ = (j) => back + (j + 0.5) * cz;

  const corner = 6,
    readyLeft = new Int32Array(nz),
    readyRight = new Int32Array(nz);
  let obstacles, openLip;

  // The paper mask covers the whole desk, even before the first pour.
  // A line through a turned rectangle is a single interval. Test its two ends
  // with the same cell centres as insideSlip, then fill the row between them.
  function layPaper(slip) {
    const covers = slipTest(slip),
      angle = slip.angle || 0,
      middle = slip.z + slip.d / 2,
      extent = (Math.abs(slip.d * Math.cos(angle)) + Math.abs(slip.w * Math.sin(angle))) / 2;
    for (let j = 0; j < nz; j++) {
      const z = centreZ(j);
      if (Math.abs(z - middle) > extent + cz) continue;
      let start = 0,
        end = nx - 1;
      while (start < nx && !covers(centreX(start), z)) start++;
      if (start === nx) continue;
      while (end > start && !covers(centreX(end), z)) end--;
      paper.fill(1, j * nx + start, j * nx + end + 1);
    }
  }

  // Only cells the stream can reach need collision and pinning. Every resistance
  // is positive, so a zero means this cell has yet to see the current desk.
  function blocked(k) {
    if (pin[k]) return solid[k];
    const i = k % nx,
      j = Math.floor(k / nx),
      x = centreX(i),
      z = centreZ(j);
    // Distance to the nearest thing that stops the liquid; inside one, or at the very edge of the
    // picture, nothing goes at all.
    const reach = 9 + 24 * patch[k];
    let near = Infinity;
    for (const w of obstacles) {
      const qx0 = Math.max(w.left - x, x - w.right, 0),
        qz0 = Math.max(w.back - z, z - w.front, 0);
      // Neither collision nor pinning can reach this far from the rounded corner.
      if (qx0 > reach + corner || qz0 > reach + corner) continue;
      const d = Math.hypot(qx0, qz0) - corner;
      near = Math.min(near, d);
    }
    // The sides of the grid hold the liquid in (it runs off only over the front lip).
    const border = Math.min(x - left, right - x, z - back, openLip ? Infinity : front - z);
    solid[k] = near <= 0 || border < 2 * Math.max(cx, cz) ? 1 : 0;
    // At layout the lip only tests the last row for obstructions.
    // Its pin also samples distant patches. Leave it uncached until all
    // fields are available instead of reading partly interpolated noise.
    if (pending.length) return solid[k];
    const sideReach = 14 + 44 * lobe[k] * lobe[k] + 14 * patch[k],
      toSide = border - 2 * Math.max(cx, cz);
    let boost = near < reach ? FILM.keepOff * (1 - near / reach) ** 2 : 0,
      notch = 1;
    // The lip: the liquid stops short of it except at its low points, where it runs over easily.
    if (openLip) {
      const toLip = front - z,
        lipReach = 8 + 20 * patch[(k * 7919) % N];
      if (toLip < lipReach) {
        let low = 0;
        for (const g of lows) low = Math.max(low, Math.exp(-(((x - g) / 6) ** 2)));
        boost = Math.max(boost, 2.5 * FILM.keepOff * (1 - toLip / lipReach) ** 2 * (1 - low));
        notch = 1 - 0.7 * low * (1 - toLip / lipReach);
      }
    }
    // The edge of the picture holds the liquid well short of it.
    if (toSide < sideReach) boost = Math.max(boost, 1.6 * FILM.keepOff * (1 - toSide / sideReach) ** 2);
    pin[k] = (paper[k] ? FILM.pinPaper : FILM.pin) * (0.2 + 0.5 * patch[k] * patch[k] + 1.5 * lobe[k] * lobe[k] + 0.12 * grain[k]) * notch + boost;
    // Keep both Float32 roundings at a paper boundary.
    if (
      i > 0 &&
      i < nx - 1 &&
      j > 0 &&
      j < nz - 1 &&
      (paper[k] !== paper[k - 1] || paper[k] !== paper[k + 1] || paper[k] !== paper[k - nx] || paper[k] !== paper[k + nx])
    )
      pin[k] += FILM.ridge;
    return solid[k];
  }

  function layout() {
    // Keep the geometry fixed until setDesk, including cells reached later.
    openLip = edges.front;
    obstacles = walls.map((w) => ({
      left: w.left + corner,
      right: w.right - corner,
      back: (w.back ?? -1e6) + corner,
      front: w.front - corner,
    }));
    sampled = false;
    readyRight.fill(-1);
    pin.fill(0);
    paper.fill(0);
    for (const slip of slips) layPaper(slip);
    // The lip belongs to the desk. A new position of a slip or the sleeve
    // must not reset the age or volume of a bead already hanging there.
    const previous = sites;
    sites = [];
    if (openLip)
      for (const g of lows) {
        const i = Math.floor((g - left) / cx);
        if (i < 3 || i > nx - 4) continue;
        const cells = [];
        for (let n = i - 2; n <= i + 2; n++) if (!blocked((nz - 1) * nx + n)) cells.push((nz - 1) * nx + n);
        if (!cells.length) continue;
        const old = previous.find((s) => s.x === g);
        sites.push(
          old ? { ...old, cells } : { x: g, cells, bead: 0, fresh: 0, age: 0, since: 9, fed: 0, tate: 0.9 + 0.2 * patch[(nz - 1) * nx + i] }
        );
      }
    // A newly covered outlet leaves its last bead in the film under the object.
    for (const site of previous) {
      if (!site.bead || sites.some((s) => s.x === site.x)) continue;
      const k = site.cells[site.cells.length >> 1];
      h[k] += site.bead / area;
      if (water) water[k] += site.fresh / area;
      deepest = Math.max(deepest, h[k]);
      include(k % nx, nz - 1);
      wake();
    }
  }
  layout();

  function wake() {
    if (mode !== "flowing") calm = 0;
    mode = "flowing";
  }

  // Coffee arriving at (x, z) with volume `volume`, travelling (vx, vz) px/s. Its momentum goes into the
  // faces around the cell, so a fast throw keeps running the way it was thrown; a fast one also throws
  // a few small satellite drops ahead of itself. Returns false if it landed off the grid.
  function land(x, z, volume, vx = 0, vz = 0, clear = 0) {
    if (!(volume > 0)) return true;
    const [i, j] = cellOf(x, z);
    if (i < 0 || j < 0 || i >= nx || j >= nz) return false;
    // The first drop can land before another render (including a still
    // frame). No partly prepared field can reach the solver.
    while (pending.length) prepare();
    let k = j * nx + i;
    // Against the turntable the coffee runs down its front instead.
    while (k + nx < N && blocked(k)) k += nx;
    if (blocked(k)) return false;
    if (!clear) creepClock = 0;
    if (clear && !water) {
      water = new Float32Array(N);
      clearFraction = new Float32Array(N);
    }
    totals.poured += volume;
    const speed = Math.hypot(vx, vz);
    let rest = volume;
    if (speed > 140 && volume > 40 && random() < clamp(speed / 900, 0, 0.5)) {
      const count = 1 + Math.floor(random() * 3);
      for (let n = 0; n < count; n++) {
        const share = volume * (0.03 + random() * 0.05),
          ahead = (0.04 + random() * 0.09) * speed,
          spread = (random() - 0.5) * 0.9,
          ux = vx / speed,
          uz = vz / speed,
          sx = x + (ux * Math.cos(spread) - uz * Math.sin(spread)) * ahead,
          sz = z + (uz * Math.cos(spread) + ux * Math.sin(spread)) * ahead;
        const [si, sj] = cellOf(sx, sz);
        if (si < 0 || sj < 0 || si >= nx || sj >= nz || blocked(sj * nx + si)) continue;
        h[sj * nx + si] += share / area;
        if (clear) water[sj * nx + si] += (clear * share) / area;
        if (h[sj * nx + si] > deepest) deepest = h[sj * nx + si];
        include(si, sj, 2);
        rest -= share;
      }
    }
    // A landing drop spreads over a small soft disc (a point would ring like a struck pond).
    const li = k % nx,
      lj = Math.floor(k / nx);
    let weights = 0;
    for (let b = -2; b <= 2; b++)
      for (let a = -2; a <= 2; a++) {
        const c = (lj + b) * nx + li + a;
        if (li + a < 0 || li + a >= nx || lj + b < 0 || lj + b >= nz || blocked(c)) continue;
        weights += dropWeight[a * a + b * b];
      }
    // The weight pass prepared solid for this exact footprint.
    for (let b = -2; b <= 2; b++)
      for (let a = -2; a <= 2; a++) {
        const c = (lj + b) * nx + li + a;
        if (li + a < 0 || li + a >= nx || lj + b < 0 || lj + b >= nz || solid[c]) continue;
        const depth = (rest * dropWeight[a * a + b * b]) / weights / area;
        h[c] += depth;
        if (clear) water[c] += depth * clear;
        if (h[c] > deepest) deepest = h[c];
      }
    include(li, lj, 4);
    // Momentum per face: volume times velocity over the cell's width, shared by the two faces around it.
    const ix = k % nx;
    if (ix > 0) qx[k - 1] += (rest * vx) / cx / 2;
    if (ix < nx - 1) qx[k] += (rest * vx) / cx / 2;
    if (k >= nx) qz[k - nx] += (rest * vz) / cz / 2;
    if (k + nx < N) qz[k] += (rest * vz) / cz / 2;
    // Tiny contributions to a drying film can use the half-second drying
    // clock. A pool which builds up under the cube starts flowing again.
    if (clear === 1 && mode !== "flowing" && h[k] < pin[k]) mode = "drying";
    else wake();
    return true;
  }

  // A landing sends a radial pulse. A roll carries a bow wave ahead of the
  // contact patch, leaving a trough behind. As with a pour, inject momentum
  // into the faces, never a height change. The usual drag, paper, pinning and
  // outflow limiter then transport both the drink and any clear meltwater.
  function disturb(x, z, radius, vx, vz, impact = 0) {
    if (box.i1 < 0 || !(radius > 0) || ![x, z, radius, vx, vz, impact].every(Number.isFinite)) return false;
    const [i0, j0] = cellOf(x - radius, z - radius),
      [i1, j1] = cellOf(x + radius, z + radius);
    // One step of contact at 60 Hz. Limit the impulse of a fast pointer fling.
    const drag = Math.min(0.16, 67 / Math.max(1, Math.hypot(vx, vz))),
      splash = clamp(impact * 0.38, 0, 190);
    let wet = false;
    for (let j = Math.max(box.j0, j0); j <= Math.min(box.j1, j1); j++)
      for (let i = Math.max(box.i0, i0); i <= Math.min(box.i1, i1); i++) {
        const k = j * nx + i;
        if (h[k] <= FILM.wet || blocked(k)) continue;
        const dx = (centreX(i) - x) / radius,
          dz = (centreZ(j) - z) / radius,
          weight = 1 - dx * dx - dz * dz;
        if (weight <= 0) continue;
        wet = true;
        const volume = 0.5 * area * h[k] * weight;
        const ix = (volume * (drag * vx + splash * dx)) / cx,
          iz = (volume * (drag * vz + splash * dz)) / cz;
        if (i > 0) qx[k - 1] += ix;
        if (i + 1 < nx) qx[k] += ix;
        if (j > 0) qz[k - nx] += iz;
        if (j + 1 < nz) qz[k] += iz;
      }
    if (wet && (vx || vz || splash)) wake();
    return wet;
  }

  // Duh picks up only surface liquid, never pigment bound to the card.
  // The caller owns the withdrawn volume until the droplets land again.
  function liftFilm(x, z, volume) {
    const [i, j] = cellOf(x, z);
    if (i < 0 || j < 0 || i >= nx || j >= nz || !(volume > 0)) return { volume: 0, clear: 0 };
    const k = j * nx + i;
    const take = Math.min(h[k] * area * 0.68, volume);
    const fraction = water && h[k] > 0 ? water[k] / h[k] : 0;
    if (take) {
      if (water) water[k] -= (fraction * take) / area;
      h[k] -= take / area;
      totals.poured -= take;
      wake();
    }
    return { volume: take, clear: take * fraction };
  }

  // How freely liquid standing `height` tall advances onto a dry cell that pins at `threshold`: not at
  // all below it, and slowly just above it (the contact line drags), so the edge moves fastest where
  // it is held least and advances in lobes rather than as one straight front.
  const advance = (height, threshold) => (height <= threshold ? 0 : Math.min(1, ((height - threshold) / threshold) * mobility));
  // After the fast spread the contact line still creeps: for about FILM.creepTime seconds after the
  // last coffee landed, standing liquid seeps a little onto the dry cell beside it whatever holds it
  // there, more where it is deeper, ever more slowly. Once a cell is wet the pool's own weight decides
  // whether it fills.
  let creepClock = 1e9,
    seeping = 0;
  // Where the line still creeps, once the pour has stopped: at first along most of the edge, then only
  // at the lobes that hold least, and nowhere after FILM.creepTime.
  const creeps = (k) =>
    seeping > 0 && creepClock > 0.8 && !paper[k] && h[k] < FILM.recede && lobe[k] > 0.52 + 0.48 * (creepClock / FILM.creepTime) ** 0.5;

  // Extend each prepared row once, including both neighbours of every wet cell.
  // The flow solver then reads its ordinary typed arrays without checking the cache.
  function prepareFlow(i0, i1, j0, j1) {
    const first = Math.max(0, i0 - 1),
      last = Math.min(nx - 1, i1 + 1);
    for (let j = Math.max(0, j0 - 1); j <= Math.min(nz - 1, j1 + 1); j++) {
      const row = j * nx;
      if (readyRight[j] < 0) {
        readyLeft[j] = first;
        readyRight[j] = first - 1;
      }
      for (let i = first; i < readyLeft[j]; i++) blocked(row + i);
      for (let i = readyRight[j] + 1; i <= last; i++) blocked(row + i);
      if (first < readyLeft[j]) readyLeft[j] = first;
      if (last > readyRight[j]) readyRight[j] = last;
    }
  }

  function flow(dt) {
    if (dt === 0) return 0;
    creepClock += dt;
    const seep = (seeping = (FILM.creep / viscosity) * Math.max(0, 1 - creepClock / FILM.creepTime) ** 2),
      // Only the rim of a pool that stands well up seeps.
      deep = 1.6;
    const G = FILM.gravity,
      wet = FILM.wet,
      drag = FILM.drag,
      viscous = FILM.viscous * viscosity,
      recede = FILM.recede,
      pinned = FILM.pin,
      pull = FILM.pull;
    let fastest = 0;
    const { i0, i1, j0, j1 } = box;
    if (i1 < 0) return 0;
    prepareFlow(i0, i1, j0, j1);
    // Faces to the right of each cell.
    const fallX = FILM.slopeX * cx;
    for (let j = j0; j <= j1; j++) {
      const row = j * nx;
      for (let i = Math.max(0, i0 - 1); i <= Math.min(nx - 2, i1); i++) {
        const a = row + i,
          b = a + 1,
          ha = h[a],
          hb = h[b];
        if ((ha < wet && hb < wet) || solid[a] || solid[b]) {
          qx[a] = 0;
          continue;
        }
        const up = qx[a] > 0 || (qx[a] === 0 && ha > hb) ? ha : hb;
        // A card sits slightly above the varnish. Equal free-surface height
        // means deeper liquid in a seam, even after it stops moving.
        let q = qx[a] + dt * G * up * (ha - hb + FILM.cardHeight * (paper[a] - paper[b]) + fallX * (warpX[a] * 3 - 0.9));
        q /= 1 + dt * (drag + viscous / (up * up + 0.04));
        if (q > 0 && hb < wet) q = Math.max(q * advance(ha, pin[b]), ha > deep && creeps(b) ? seep * ha : 0);
        else if (q < 0 && ha < wet) q = Math.min(q * advance(hb, pin[a]), hb > deep && creeps(a) ? -seep * hb : 0);
        qx[a] = q;
      }
    }
    // Faces toward the visitor from each cell. The desk falls a little toward the visitor (no desk is
    // quite level): a deep pool creeps that way, a thin film stays pinned where it is.
    const fall = FILM.slope * cz;
    for (let j = Math.max(0, j0 - 1); j <= Math.min(nz - 2, j1); j++) {
      const row = j * nx;
      for (let i = i0; i <= i1; i++) {
        const a = row + i,
          b = a + nx,
          ha = h[a],
          hb = h[b];
        if ((ha < wet && hb < wet) || solid[a] || solid[b]) {
          qz[a] = 0;
          continue;
        }
        const up = qz[a] > 0 || (qz[a] === 0 && ha > hb) ? ha : hb;
        let q = qz[a] + dt * G * up * (ha - hb + FILM.cardHeight * (paper[a] - paper[b]) + fall * (0.25 + 1.5 * warpZ[a]));
        q /= 1 + dt * (drag + viscous / (up * up + 0.04));
        if (q > 0 && hb < wet) q = Math.max(q * advance(ha, pin[b]), ha > deep && creeps(b) ? seep * ha : 0);
        else if (q < 0 && ha < wet) q = Math.min(q * advance(hb, pin[a]), hb > deep && creeps(a) ? -seep * hb : 0);
        qz[a] = q;
      }
    }
    // A little viscosity across the flow: neighbouring faces share their speed, so a falling stream
    // spreads as a smooth lobe instead of ringing like a struck pond.
    for (let j = Math.max(1, j0); j <= Math.min(nz - 2, j1); j++)
      for (let i = Math.max(1, i0); i <= Math.min(nx - 2, i1); i++) {
        const k = j * nx + i;
        if (qx[k]) qx[k] = 0.6 * qx[k] + 0.1 * (qx[k - 1] + qx[k + 1] + qx[k - nx] + qx[k + nx]);
        if (qz[k]) qz[k] = 0.6 * qz[k] + 0.1 * (qz[k - 1] + qz[k + 1] + qz[k - nx] + qz[k + nx]);
      }
    // Dewetting: on the desk (not paper, which drinks it), a thin fringe at the edge of the liquid pulls
    // back into its thickest wet neighbour, so a thrown film gathers into beads and lobes.
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const k = j * nx + i,
          hk = h[k];
        if (paper[k] || hk <= 0 || hk >= recede * (0.6 + (0.4 * pin[k]) / pinned)) continue;
        let best = -1,
          tallest = hk,
          dryBeside = false;
        for (let side = 0; side < 4; side++) {
          const n =
            side === 0
              ? i > 0
                ? k - 1
                : -1
              : side === 1
                ? i < nx - 1
                  ? k + 1
                  : -1
                : side === 2
                  ? j > 0
                    ? k - nx
                    : -1
                  : j < nz - 1
                    ? k + nx
                    : -1;
          if (n < 0 || solid[n]) continue;
          if (h[n] < wet) dryBeside = true;
          else if (h[n] > tallest) {
            tallest = h[n];
            best = n;
          }
        }
        // A fringe at the edge draws back into the liquid.
        // (While the line still creeps, the rim of a standing pool stays where it has got to.)
        if (best < 0 || !dryBeside || (creeps(k) && tallest > recede)) continue;
        const moved = Math.min(hk, hk * pull * dt);
        if (water) {
          const part = (water[k] * moved) / hk;
          water[k] -= part;
          water[best] += part;
        }
        h[k] -= moved;
        h[best] += moved;
      }
    // Limit outgoing flow to what remains after the fringe has pulled back. Using the earlier
    // height would let a cell send the same liquid to its neighbour and out through a face.
    const iA = Math.max(0, i0 - 1),
      iB = Math.min(nx - 1, i1 + 1),
      jA = Math.max(0, j0 - 1),
      jB = Math.min(nz - 1, j1 + 1);
    for (let j = jA; j <= jB; j++)
      for (let i = iA, k = j * nx + iA; i <= iB; i++, k++) {
        let out = 0;
        if (i < nx - 1 && qx[k] > 0) out += qx[k];
        if (i > 0 && qx[k - 1] < 0) out -= qx[k - 1];
        if (j < nz - 1 && qz[k] > 0) out += qz[k];
        if (j > 0 && qz[k - nx] < 0) out -= qz[k - nx];
        out *= dt;
        if (water) clearFraction[k] = h[k] > 0 ? water[k] / h[k] : 0;
        const have = h[k] * area;
        scale[k] = out > have ? have / out : 1;
      }
    let top = 0;
    for (let j = jA; j <= jB; j++)
      for (let i = iA, k = j * nx + iA; i <= iB; i++, k++) {
        // A detached drop can leave a large still region inside the box.
        // Skip transport only when all four faces are idle. Equal inflow
        // and outflow can still carry meltwater through a cell.
        if (qx[k] === 0 && qz[k] === 0 && (i === 0 || qx[k - 1] === 0) && (j === 0 || qz[k - nx] === 0)) {
          if (water) water[k] = clamp(water[k], 0, h[k]);
          if (h[k] > top) top = h[k];
          continue;
        }
        let net = 0;
        if (i < nx - 1) {
          qx[k] *= qx[k] > 0 ? scale[k] : scale[k + 1];
          net -= qx[k];
        }
        if (i > 0) net += qx[k - 1];
        if (j < nz - 1) {
          qz[k] *= qz[k] > 0 ? scale[k] : scale[k + nx];
          net -= qz[k];
        }
        if (j > 0) net += qz[k - nx];
        // Both neighbours of a face see the same flux and the same
        // upstream concentration, even when total inflow equals outflow.
        if (water) {
          let transfer = 0;
          if (i < nx - 1) transfer -= qx[k] * clearFraction[qx[k] > 0 ? k : k + 1];
          if (i > 0) transfer += qx[k - 1] * clearFraction[qx[k - 1] > 0 ? k - 1 : k];
          if (j < nz - 1) transfer -= qz[k] * clearFraction[qz[k] > 0 ? k : k + nx];
          if (j > 0) transfer += qz[k - nx] * clearFraction[qz[k - nx] > 0 ? k - nx : k];
          water[k] = clamp(water[k] + (transfer * dt) / area, 0, Math.max(0, h[k] + (net * dt) / area));
        }
        if (net) {
          h[k] = Math.max(0, h[k] + (net * dt) / area);
          // The box already has a one-cell margin around every interior cell.
          if ((i <= i0 || i >= i1 || j <= j0 || j >= j1) && h[k] > 0) include(i, j);
        }
        if (h[k] > top) top = h[k];
        const f = Math.abs(qx[k]) + Math.abs(qz[k]);
        if (f > fastest) fastest = f;
      }
    // (Dewetting moved liquid only within these rows, and the rest of the grid is dry.)
    deepest = top;
    return fastest;
  }

  // Soaking, wicking, drying, and the ring. dt may be long while nothing flows; it is split here so the
  // wicking stays stable.
  function settle(dt) {
    let anything = false,
      deskWet = false,
      deskRing = false;
    const parts = Math.max(1, Math.ceil((dt * wick * 2.2) / Math.min(cx, cz) ** 2));
    const step = dt / parts;
    const { i0, i1, j0, j1 } = box;
    if (i1 < 0) return false;
    for (let p = 0; p < parts; p++) {
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const k = j * nx + i;
          if (paper[k] && h[k] > 0) {
            const room = FILM.paperHolds - damp[k];
            if (room > 0) {
              const take = Math.min(h[k], room, soak * step * (room / FILM.paperHolds) * (0.5 + h[k]));
              const clear = water ? (take * water[k]) / h[k] : 0;
              if (water) water[k] -= clear;
              h[k] -= take;
              damp[k] += take;
              stain[k] += (take - clear) * FILM.colour;
              totals.soaked += take * area;
            }
          }
        }
      // Moisture runs along the fibres to drier paper, carrying colour with it, a little more of the
      // colour to the front where it dries (the feathered, darker edge of a stain).
      const D = (wick * step) / (cx * cz);
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const a = j * nx + i;
          if (!paper[a] || damp[a] < 0.02) continue;
          for (let side = 0; side < 4; side++) {
            const b =
              side === 0
                ? i < nx - 1
                  ? a + 1
                  : -1
                : side === 1
                  ? j < nz - 1
                    ? a + nx
                    : -1
                  : side === 2
                    ? i > 0
                      ? a - 1
                      : -1
                    : j > 0
                      ? a - nx
                      : -1;
            if (b < 0 || !paper[b] || damp[b] >= damp[a]) continue;
            // Only damp paper needs a fibre sample. Preserve the single-precision
            // value that would have been stored in a grid for the entire desk.
            const k = side < 2 ? a : b;
            const fibre = side === 0 || side === 2 ? Math.fround(0.35 + 1.5 * grain[k] * grain[k]) : Math.fround(0.25 + 1.1 * grain[(k * 7919) % N]);
            const moved = Math.min(damp[a] * 0.2, D * fibre * (damp[a] - damp[b]));
            if (moved <= 0) continue;
            // Chromatography: the coffee's colour travels with the water but is held back by the fibres
            // (and never richer than the coffee itself), so a pale damp band runs ahead of the brown.
            const carried = Math.min(stain[a] / Math.max(damp[a], 1e-4), FILM.colour) * moved * FILM.retard;
            damp[a] -= moved;
            damp[b] += moved;
            stain[a] -= carried;
            stain[b] += carried;
            // A step moves the damp front to a direct neighbour. Only the two
            // outer rows and columns can put that neighbour in or beyond the margin.
            if (i <= i0 + 1 || i >= i1 - 1 || j <= j0 + 1 || j >= j1 - 1) include(b % nx, Math.floor(b / nx));
          }
        }
      // Evaporation. A wet cell at the edge of the liquid takes the coffee it loses there with it.
      deepest = 0;
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const k = j * nx + i;
          if (h[k] > 0) {
            anything = true;
            const edge =
              (i > 0 && h[k - 1] < FILM.wet) ||
              (i < nx - 1 && h[k + 1] < FILM.wet) ||
              (j > 0 && h[k - nx] < FILM.wet) ||
              (j < nz - 1 && h[k + nx] < FILM.wet);
            let gone = Math.min(h[k], FILM.evaporate * step * (edge ? 1.6 : 1));
            // (Not while the line still creeps: the film it has seeped onto would be gone at once.)
            if (edge && h[k] - gone < FILM.dry && !creeps(k)) gone = h[k];
            const colour = water ? Math.max(0, 1 - water[k] / h[k]) : 1;
            if (water) water[k] *= 1 - gone / h[k];
            h[k] -= gone;
            if (h[k] > deepest) deepest = h[k];
            totals.evaporated += gone * area;
            ring[k] += gone * colour * FILM.ring * (edge ? 3.2 : 0.35);
            if (paper[k]) stain[k] += gone * colour * FILM.ring * (edge ? 0.8 : 0.1);
          }
          if (damp[k] > 0) {
            anything = true;
            // Damp paper dries in proportion to how wet it is (barely damp fibres hold their water), and
            // finishes once it is all but dry.
            const gone = Math.min(damp[k], FILM.evaporatePaper * step * Math.max(0.25, damp[k] / FILM.paperHolds) * (damp[k] < 0.01 ? 4 : 1));
            damp[k] -= gone;
            totals.evaporated += gone * area;
          }
          if (!paper[k]) {
            if (h[k] > 0) deskWet = true;
            else if (ring[k] > 0) deskRing = true;
          }
        }
    }
    // Once the desk is dry, its ring fades, all of it together and steadily; on paper the stain stays.
    if (!deskWet && deskRing) {
      deskFade -= dt / FILM.ringFade;
      anything = true;
      if (deskFade <= 0) {
        for (let k = 0; k < N; k++) if (!paper[k]) ring[k] = 0;
        deskFade = 1;
      }
    } else if (deskWet) deskFade = 1;
    return anything;
  }

  // At each low point of the lip the liquid gathers into a hanging bead; it swells for a while and
  // falls once heavy (sooner if it fills fast, later as the pool drains), with now and then a small
  // satellite behind it. No more than maxDrops fall from one spill. Returns the drops released.
  const hangTime = 0.4;
  function drip(dt, remaining) {
    const released = [];
    sinceDrop += dt;
    // Drops come about half a second apart at first, then slower and slower as the pool drains.
    const gap = 0.45 + 0.24 * totals.drops;
    for (const s of sites) {
      s.since += dt;
      let fed = 0;
      if (totals.drops < maxDrops && s.bead < 1.25 * FILM.bead)
        for (const c of s.cells)
          if (h[c] > FILM.hold) {
            const take = (h[c] - FILM.hold) * Math.min(1, dt * 14);
            if (water) {
              const fresh = (water[c] * take) / h[c];
              s.fresh += fresh * area;
              water[c] -= fresh;
            }
            h[c] -= take;
            fed += take * area;
          }
      s.bead += fed;
      s.fed = fed / Math.max(dt, 1e-4);
      if (s.bead <= 0) continue;
      s.age += dt;
      const full = FILM.bead;
      // Tate's law: a pendant drop lets go once its weight beats the surface tension holding it, at much
      // the same volume every time (a little more or less from one drip point to the next).
      if (totals.drops < maxDrops && sinceDrop > gap && s.bead >= full * s.tate && s.age >= hangTime) {
        const satellite = random() < 0.45 ? s.bead * 0.08 : 0;
        // Time spent in free flight before this frame is drawn. The neck,
        // weight and spacing thresholds can each be the last to give way.
        const excess = fed > 0 ? dt * Math.min(1, (s.bead - full * s.tate) / fed) : dt;
        const age = remaining + Math.min(excess, s.age - hangTime, sinceDrop - gap);
        released.push({ x: s.x, z: front, volume: s.bead - satellite, out: [0, 1], age });
        if (satellite) released.push({ x: s.x + (random() - 0.5), z: front, volume: satellite, out: [0, 1], age, satellite: true });
        totals.fallen += s.bead;
        totals.drops += 1;
        s.fresh = s.bead = 0;
        s.age = 0;
        s.since = 0;
        sinceDrop = 0;
      } else if (s.age > 3 && fed === 0) {
        // Too small to fall and nothing more coming: it draws back onto the lip.
        const k = s.cells[s.cells.length >> 1];
        h[k] += s.bead / area;
        if (water) water[k] += s.fresh / area;
        deepest = Math.max(deepest, h[s.cells[s.cells.length >> 1]]);
        s.fresh = s.bead = 0;
        s.age = 0;
      }
    }
    return released;
  }

  // Advances the spill by dt seconds. Returns the drops that fell off the desk this step.
  function step(dt, remaining = 0) {
    if (mode === "asleep" || !(dt > 0)) return [];
    // A long step (a stalled frame, or drying run quickly) is taken as several short ones while the
    // liquid still moves: the flow is only stable, and only keeps its volume, a little at a time.
    if (mode === "flowing" && dt > 1 / 30) {
      const parts = Math.ceil(dt * 30);
      let fell = [];
      const sub = dt / parts;
      for (let p = 0; p < parts; p++) fell = fell.concat(step(sub, remaining + (parts - p - 1) * sub));
      return fell;
    }
    since += dt;
    let released = [];
    const wasFlowing = mode === "flowing";
    if (wasFlowing) {
      // A Courant number of 0.62: the drag and the outflow limit keep the flow stable at it, and a
      // morning pour then takes about 1.7 flow steps a frame where 0.42 took 2.2.
      const limit = (0.62 * Math.min(cx, cz)) / Math.sqrt(FILM.gravity * Math.max(deepest, 0.5));
      const parts = Math.min(6, Math.max(1, Math.ceil(dt / limit))),
        sub = dt / parts;
      let fastest = 0;
      for (let p = 0; p < parts; p++) {
        fastest = Math.max(fastest, flow(sub));
        released = released.concat(drip(sub, remaining + (parts - p - 1) * sub));
      }
      // Asleep once nothing has moved more than a trickle for half a second.
      calm = fastest < 6 * area && !released.length ? calm + dt : 0;
      if (calm > 0.5) {
        mode = "drying";
        qx.fill(0);
        qz.fill(0);
      }
    }
    const busy = settle(dt);
    shrink();
    if (!wasFlowing) released = released.concat(drip(dt, remaining));
    if (!busy && mode === "drying") mode = "asleep";
    last = released.length;
    return released;
  }

  // Runs the flow until it comes to rest (or `seconds` pass), for a picture that does not move.
  function relax(seconds = 8, dt = 1 / 60) {
    const fell = [];
    for (let t = 0; t < seconds && mode === "flowing"; t += dt) fell.push(...step(dt));
    return fell;
  }

  // Runs on until everything has dried.
  function dryOut(seconds = 400) {
    relax();
    for (let t = 0; t < seconds && mode !== "asleep"; t += 0.25) step(0.25);
  }

  // The mug set down in coffee: a ring of liquid pressed out round its foot, and a ring left there.
  function stamp(x, z, radius) {
    const [i0, j0] = cellOf(x - radius - cx, z - radius - cz),
      [i1, j1] = cellOf(x + radius + cx, z + radius + cz);
    let wetUnder = 0;
    for (let j = Math.max(0, j0); j <= Math.min(nz - 1, j1); j++)
      for (let i = Math.max(0, i0); i <= Math.min(nx - 1, i1); i++) {
        const k = j * nx + i,
          d = Math.hypot(centreX(i) - x, centreZ(j) - z);
        if (Math.abs(d - radius) < 1.6 * Math.max(cx, cz) && h[k] > FILM.wet) {
          const pigment = water ? Math.max(0, 1 - water[k] / h[k]) : 1;
          ring[k] += 0.5 * pigment;
          if (paper[k]) stain[k] += 0.25 * pigment;
          wetUnder++;
        }
      }
    if (wetUnder && mode === "asleep") mode = "drying";
    return wetUnder;
  }

  function measure() {
    let liquid = 0,
      wetCells = 0,
      stainedCells = 0,
      damped = 0;
    for (const s of sites) liquid += s.bead / area;
    for (let k = 0; k < N; k++) {
      liquid += h[k];
      damped += damp[k];
      if (h[k] > 0.25) wetCells++;
      if (paper[k] && stain[k] > 0.05) stainedCells++;
    }
    return {
      poured: totals.poured,
      liquid: liquid * area,
      damp: damped * area,
      soaked: totals.soaked,
      fallen: totals.fallen,
      evaporated: totals.evaporated,
      drops: totals.drops,
      wetArea: wetCells * area,
      stainedArea: stainedCells * area,
      mode,
    };
  }

  return {
    nx,
    nz,
    bounds: { left, right, back, front },
    edges,
    cell: [cx, cz],
    h,
    damp,
    stain,
    ring,
    paper,
    prepare,
    land,
    disturb,
    liftFilm,
    get water() {
      return water;
    },
    step,
    relax,
    dryOut,
    stamp,
    measure,
    // Paper slips, and what stands on the desk ({left, right, front, back?}: the turntable, the record's
    // sleeve), in desk pixels. Recomputed on resize; the liquid stays.
    setDesk({ slips: next = [], walls: nextWalls = [] } = {}) {
      slips = next;
      walls = nextWalls;
      layout();
    },
    get mode() {
      return mode;
    },
    get walls() {
      return walls;
    },
    get slips() {
      return slips;
    },
    get dripping() {
      return last;
    },
    // The cells that hold anything, a cell wider: {i0, i1, j0, j1} (empty when i1 < 0).
    get box() {
      return box;
    },
    // The low points of the lip where the liquid runs over (desk x), or none if the front is closed.
    get lows() {
      return edges.front ? sites.map((s) => s.x) : [];
    },
    // Beads hanging from the lip: where, how big, and how near to falling (0..1).
    // A fast pour can supply the whole bead in one step. The neck
    // still takes time to stretch as gravity pulls it away from the lip.
    get beads() {
      return sites
        .filter((s) => s.bead > 0)
        .map((s) => ({ x: s.x, z: front, volume: s.bead, ripe: Math.min(1, s.bead / (FILM.bead * s.tate), s.age / hangTime) }));
    },
    // How much of the varnished desk's dried ring is still to be seen (it fades all together).
    get deskFade() {
      return deskFade;
    },
    get empty() {
      return mode === "asleep" && totals.poured === 0;
    },
    // Liquid thickness at a desk point (nearest cell).
    at(x, z) {
      const [i, j] = cellOf(x, z);
      return i < 0 || j < 0 || i >= nx || j >= nz ? 0 : h[j * nx + i];
    },
    isPaper(x, z) {
      const [i, j] = cellOf(x, z);
      return i >= 0 && j >= 0 && i < nx && j < nz && paper[j * nx + i] === 1;
    },
  };
}
