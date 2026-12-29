import * as THREE from "../../three.module.min.js";

// The gym's opening runs diagonally in plan. Measure along the sill from
// (6, 5.2) to (11, 1.5), with positive depth into the room. Its bronze
// inlays sit 46 mm either side of centre. See refine_coastal_cliff_passage.py.
const span = Math.hypot(5, 3.7),
  dx = 5 / span,
  dz = 3.7 / span;
const hinge = 0.046,
  start = 0.82,
  end = span - 0.08,
  count = 6;
const width = (end - start) / count;
const base = 0.032,
  head = 2.497;

function point(u, z, y) {
  return [6 + u * dx + z * dz, y, 5.2 - u * dz + z * dx];
}

// Underside of the 48-segment reveal from coastal_workout_garden.py.
// The original vault is circular in a section across x, not along the sill.
function crown(u) {
  const radius = (2.5 ** 2 + 0.9 ** 2) / 1.8;
  return 3.48 - radius + Math.sqrt(radius ** 2 - (dx * u - 2.5) ** 2);
}

// Keep the existing two meshes, their material bindings and their ownership.
// Each bronze face gets its own vertices for crisp edges.
function batch(bronze = false) {
  const positions = [],
    colors = [],
    indices = [];
  return {
    face(a, b, c, d, tint = 1) {
      const i = positions.length / 3;
      positions.push(...a, ...b, ...c, ...d);
      indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
      if (bronze) for (let j = 0; j < 4; j++) colors.push(tint, tint, tint, 1);
    },
    finish() {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      if (bronze) g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 4));
      g.setIndex(indices);
      g.computeVertexNormals();
      return g;
    },
  };
}

function build(opening) {
  const bronze = batch(true),
    glass = batch();
  // A local frame follows each rotating leaf. Bars carry a lighter weather
  // edge and a shaded return, all on the house's existing bronze material.
  function plane(u = 0, z = 0, cos = 1, sin = 0) {
    const p = (x, y, d = 0) => point(u + cos * x - sin * d, z + sin * x + cos * d, y);
    function bar(a, b, lo, hi, depth, centre = 0, tint = 1) {
      const side = (offset) => [p(a, lo, offset), p(b, lo, offset), p(b, hi, offset), p(a, hi, offset)];
      const front = side(centre - depth / 2),
        back = side(centre + depth / 2);
      bronze.face(...back, tint);
      bronze.face(front[3], front[2], front[1], front[0], tint);
      for (let k = 0; k < 4; k++) {
        const j = (k + 1) % 4;
        bronze.face(front[k], front[j], back[j], back[k], tint * (k === 2 ? 1.18 : 0.8));
      }
    }
    const pane = (a, b, lo, topA, topB = topA) => glass.face(p(a, lo), p(b, lo), p(b, topB), p(a, topA));
    return { bar, pane };
  }
  const { bar, pane } = plane();
  // The stone sill starts 350 mm in from the wall. Return the fixed light
  // into a plinth there so neither a track nor a pane floats above the floor.
  bar(0, start, -0.014, 0.076, 0.102);
  bar(0, 0.064, 0.076, 2.589, 0.102);
  bar(start - 0.052, start, 0.076, head, 0.09);
  // The offset hinges add 29 mm to the reach just before the leaves come
  // straight. A 42 mm receiving channel gives the leading stile room to turn.
  bar(end + 0.042, span, -0.014, 2.589, 0.102);
  for (const side of [-1, 1]) bar(end - 0.004, end + 0.042, 0.003, head, 0.012, 0.047 * side);
  bar(end, end + 0.042, head, 2.589, 0.102);
  pane(0.06, start - 0.048, 0.071, head + 0.004);
  // A straight carrier passes under the arch. The fanlight above it is fixed.
  bar(0.064, end, head, 2.564, 0.118);
  for (const side of [-1, 1]) bar(0.064, end, 2.55, 2.565, 0.008, 0.062 * side, 1.55);
  for (let i = 0; i < 48; i++) {
    const a = (span * i) / 48,
      b = (span * (i + 1)) / 48;
    pane(a, b, 2.56, crown(a) + 0.01, crown(b) + 0.01);
  }
  for (let i = 0; i < count; i += 2) {
    const axis = start + i * width;
    bar(axis - 0.014, axis + 0.014, 2.564, crown(axis) + 0.012, 0.043);
  }
  // Even pins run along the outer track. Odd pins swing into the garden.
  // The hinge axis is outside the glass plane, so the folded leaves keep
  // their thickness and cannot pass through each other. The fixed pane at
  // the south end gives the tips room to pass the stone return wall.
  const theta = (opening * Math.PI) / 2,
    c = Math.cos(theta),
    s = Math.sin(theta);
  const step = width * c + 2 * hinge * s;
  const low = hinge * (c - 1);
  for (let i = 0; i < count; i++) {
    const odd = i % 2;
    const foot = start + i * step;
    const part = plane(foot + hinge * s, low - (odd ? width * s : 0), c, odd ? s : -s);
    const stile = 0.031;
    part.pane(stile - 0.004, width - stile + 0.004, 0.083, head - 0.03);
    part.bar(0, stile, base, head, 0.055);
    part.bar(width - stile, width, base, head, 0.055);
    part.bar(stile, width - stile, base, 0.088, 0.053);
    // A soft sweep bridges the 2 mm fall across the stone threshold.
    part.bar(0, width, 0.029, base, 0.009, 0, 0.32);
    part.bar(stile, width - stile, head - 0.035, head, 0.053);
    // The alternating knuckles return to the two bronze lines at closure.
    for (const y of [0.16, 1.18, 2.28]) {
      const sense = odd ? 1 : -1;
      part.bar(0, 0.019, y, y + 0.078, 0.022, 0.036 * sense, 1.55);
      if (i < count - 1) part.bar(width - 0.019, width, y, y + 0.078, 0.022, -0.036 * sense, 1.55);
      // A pin on the common axis connects the leaves in every pose.
      const level = odd ? low - width * s + hinge * c : -hinge;
      const pin = plane(foot, level);
      pin.bar(-0.009, 0.009, y - 0.006, y + 0.084, 0.018, 0, 1.85);
    }
    if (!odd) {
      bar(foot - 0.012, foot + 0.012, head - 0.017, head, 0.025, -hinge, 1.4);
      bar(foot - 0.013, foot + 0.013, 0.031, 0.064, 0.032, -hinge + 0.009);
    }
    if (i === count - 1) {
      // Pull on the free stile. The grip faces away from its neighbour
      // when the doors park.
      for (const y of [0.91, 1.19]) {
        part.bar(width - 0.105, width - 0.018, y, y + 0.02, 0.014, -0.032, 1.65);
        part.bar(width - 0.105, width - 0.085, y, y + 0.02, 0.046, -0.056, 1.65);
      }
      part.bar(width - 0.105, width - 0.085, 0.91, 1.21, 0.019, -0.087, 1.8);
    }
  }
  return { frame: bronze.finish(), glass: glass.finish() };
}

const fitted = new WeakMap();
// The public walkway stays open. The closure and intermediate folds are
// inspection poses of the very same six leaves, never a second facade.
export function fitGymGlazing(shell, opening = 1) {
  const frame = shell?.getObjectByName("core_workout_garden_retracting_frames__dark_bronze");
  const glass = shell?.getObjectByName("core_workout_garden_parked_glazing__facade_low-iron_glass");
  if (!frame?.isMesh || !glass?.isMesh || !shell.getObjectByName("core_gym_front_frame")) return false;
  if (fitted.get(frame) === opening) return true;
  const next = build(opening);
  for (const [mesh, geometry] of [
    [frame, next.frame],
    [glass, next.glass],
  ]) {
    mesh.geometry.dispose();
    mesh.geometry = geometry;
  }
  fitted.set(frame, opening);
  return true;
}
