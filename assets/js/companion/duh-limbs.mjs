import { clamp } from "./duh-motion.mjs";
import { randomSource } from "./behaviour.mjs";

// Duh's thin arms and legs, its hanging pendulum and its toddling gait. Everything here is in
// viewport pixels and has no DOM; the page controller poses it and the portrait draws it.
export const DUH_LIMB = Object.freeze({
  width: 2.5,
  arm: 44,
  leg: 26,
  shoulder: [21, -6],
  hip: [9, 15],
  // How far the legs lift the body when it stands, and the hanging length from hands to centre.
  stand: 11,
  hang: 46,
  grow: 0.18,
  tuck: 0.14,
});
const smooth = (u) => u * u * (3 - 2 * u);

// A damped pendulum hanging from two hands on an edge, with a little give in the arms.
// Energy only ever falls: damping removes it, kicks are the only way in.
export function createDuhPendulum({ length = DUH_LIMB.hang, gravity = 1100, damping = 1.5 } = {}) {
  const p = { angle: 0, omega: 0, stretch: 0, stretchV: 0, length };
  const k = 420,
    give = 14;
  return {
    state: p,
    set(angle = 0, omega = 0, stretch = 0, stretchV = 0) {
      Object.assign(p, { angle: clamp(angle, -1.1, 1.1), omega: clamp(omega, -9, 9), stretch, stretchV });
    },
    kick(omega = 0, stretchV = 0) {
      p.omega = clamp(p.omega + omega, -9, 9);
      p.stretchV = clamp(p.stretchV + stretchV, -300, 300);
    },
    setLength(length) {
      p.length = clamp(length, 10, 60);
    },
    step(dt, still = false) {
      if (still) {
        Object.assign(p, { angle: 0, omega: 0, stretch: 0, stretchV: 0 });
        return p;
      }
      dt = clamp(dt, 0, 0.05);
      const steps = Math.max(1, Math.ceil(dt * 240)),
        d = dt / steps;
      for (let i = 0; i < steps; i++) {
        // Semi-implicit Euler with the damping applied exactly keeps the energy monotone.
        p.omega += -(gravity / p.length) * Math.sin(p.angle) * d;
        p.omega *= Math.exp(-damping * d);
        p.angle = clamp(p.angle + p.omega * d, -1.2, 1.2);
        p.stretchV += -k * p.stretch * d;
        p.stretchV *= Math.exp(-give * d);
        p.stretch = clamp(p.stretch + p.stretchV * d, -8, 6);
      }
      return p;
    },
    energy() {
      return (
        0.5 * p.length * p.length * p.omega * p.omega +
        gravity * p.length * (1 - Math.cos(p.angle)) +
        0.5 * k * p.stretch * p.stretch +
        0.5 * p.stretchV * p.stretchV
      );
    },
    resting() {
      return this.energy() < 0.6;
    },
    // Body centre for hands centred at (hx, hy).
    body(hx, hy) {
      const l = p.length + p.stretch;
      return { x: hx + Math.sin(p.angle) * l, y: hy + Math.cos(p.angle) * l };
    },
  };
}

// Toddling steps. A planted foot keeps its x until it lifts; the swing foot lands half a step ahead
// of where the hip will be, so steady walking moves each foot two body-steps per stride.
export function createDuhGait({ stepTime = 0.27, hip = DUH_LIMB.hip[0], lift = 4.5, rock = 0.105, vary = 0.08, seed = 7 } = {}) {
  // A baby, not a metronome: each step gets its own length and timing, about 8 percent either way,
  // from a seeded source so a walk can be replayed. Only the swing foot varies; a planted one never moves.
  const random = randomSource(seed);
  let thisStep = stepTime,
    thisStride = 1,
    thisLift = lift;
  const feet = [
    { side: -1, x: 0, from: 0, to: 0, lift: 0, planted: true },
    { side: 1, x: 0, from: 0, to: 0, lift: 0, planted: true },
  ];
  let swing = -1,
    phase = 0,
    steps = 0,
    lastSwing = 1,
    lastBody = 0;
  const nominal = (f, bodyX) => bodyX + f.side * hip;
  function reset(bodyX) {
    for (const f of feet) Object.assign(f, { x: nominal(f, bodyX), from: nominal(f, bodyX), to: nominal(f, bodyX), lift: 0, planted: true });
    swing = -1;
    phase = 0;
  }
  function update(dt, bodyX, vx, still = false) {
    let landed = false;
    lastBody = bodyX;
    if (still) {
      reset(bodyX);
      return pose(landed);
    }
    dt = clamp(dt, 0, 0.05);
    if (swing < 0) {
      const idle = Math.abs(vx) < 1 && feet.every((f) => Math.abs(f.x - nominal(f, bodyX)) < 1.5);
      if (!idle) {
        // Step with the foot that is furthest behind, alternating when they are level. Standing
        // still there is no behind: the foot furthest from its place steps, whichever side it is on
        // (a forced forward reading never chose a foot left ahead, and the other marched in place).
        const dir = Math.abs(vx) < 1 ? 0 : Math.sign(vx);
        const lag = feet.map((f) => (dir ? (nominal(f, bodyX) - f.x) * dir : Math.abs(nominal(f, bodyX) - f.x)));
        swing = Math.abs(lag[0] - lag[1]) < 1 ? 1 - lastSwing : lag[0] > lag[1] ? 0 : 1;
        const f = feet[swing];
        thisStep = stepTime * (1 + (random() * 2 - 1) * vary);
        thisStride = 1 + (random() * 2 - 1) * vary;
        thisLift = lift * (1 + (random() * 2 - 1) * vary * 2);
        f.from = f.x;
        f.to = nominal(f, bodyX) + vx * thisStep * 1.5 * thisStride;
        f.planted = false;
        phase = 0;
      }
    }
    if (swing >= 0) {
      phase += dt / thisStep;
      const f = feet[swing];
      // The landing spot follows the body while the foot is in the air, never after.
      f.to += (nominal(f, bodyX) + vx * thisStep * (1.5 - phase) * thisStride - f.to) * Math.min(1, dt * 6);
      const u = smooth(clamp(phase, 0, 1));
      f.x = f.from + (f.to - f.from) * u;
      f.lift = Math.sin(Math.PI * clamp(phase, 0, 1)) * thisLift;
      if (phase >= 1) {
        f.x = f.to;
        f.lift = 0;
        f.planted = true;
        lastSwing = swing;
        swing = -1;
        phase = 0;
        steps++;
        landed = true;
      }
    }
    return pose(landed);
  }
  function pose(landed) {
    const side = swing >= 0 ? feet[swing].side : 0,
      s = Math.sin(Math.PI * clamp(phase, 0, 1));
    return {
      feet: feet.map((f) => ({ ...f })),
      swing,
      phase,
      steps,
      landed,
      idle: swing < 0 && feet.every((f) => Math.abs(f.x - nominal(f, lastBody)) < 1.5),
      // Lean over the planted foot, and rise a little as the body passes over it.
      rock: -side * rock * s,
      bob: -1.6 * s,
    };
  }
  return { reset, update, evidence: () => pose(false) };
}

// Four limbs with a little lag: a free hand or foot follows its target a moment late and
// overshoots slightly; a pinned one (a hand on an edge, a planted foot) is exactly where it is put.
export function createDuhRig() {
  const ends = Array.from({ length: 4 }, () => ({ x: 0, y: 0, vx: 0, vy: 0, ready: false }));
  let extend = 0,
    shown = 0,
    goal = 0;
  const roots = (bx, by, tilt) => {
    const c = Math.cos(tilt),
      s = Math.sin(tilt);
    const at = ([x, y]) => [bx + x * c - y * s, by + x * s + y * c];
    const [sx, sy] = DUH_LIMB.shoulder,
      [hx, hy] = DUH_LIMB.hip;
    return [at([-sx, sy]), at([sx, sy]), at([-hx, hy]), at([hx, hy])];
  };
  let knees = [];
  function update(dt, { body, tilt = 0, show = 0, targets = [], still = false }) {
    dt = clamp(dt, 0, 0.05);
    goal = show;
    knees = targets.map((t) => t?.knee || null);
    const r = roots(body.x, body.y, tilt);
    // Grow over about 180 ms, tuck over about 140 ms, eased at both ends.
    if (still) extend = show;
    else extend = show > extend ? Math.min(show, extend + dt / DUH_LIMB.grow) : Math.max(show, extend - dt / DUH_LIMB.tuck);
    shown = smooth(clamp(extend, 0, 1));
    ends.forEach((e, i) => {
      const t = targets[i] || { x: r[i][0], y: r[i][1] };
      const max = i < 2 ? DUH_LIMB.arm : DUH_LIMB.leg;
      if (!e.ready || t.pin || still) {
        Object.assign(e, { x: t.x, y: t.y, vx: 0, vy: 0, ready: true });
      } else {
        const steps = Math.max(1, Math.ceil(dt * 120)),
          d = dt / steps;
        for (let k = 0; k < steps; k++) {
          e.vx += ((t.x - e.x) * 260 - e.vx * 21) * d;
          e.vy += ((t.y - e.y) * 260 - e.vy * 21) * d;
          e.x += e.vx * d;
          e.y += e.vy * d;
        }
      }
      // A free limb never stretches past its length; a pinned one stays exactly where it holds.
      if (t.pin) return;
      const dx = e.x - r[i][0],
        dy = e.y - r[i][1],
        len = Math.hypot(dx, dy);
      if (len > max) {
        e.x = r[i][0] + (dx / len) * max;
        e.y = r[i][1] + (dy / len) * max;
      }
    });
    return pose(r);
  }
  function pose(r) {
    return {
      shown,
      limbs: ends.map((e, i) => ({
        kind: i < 2 ? "arm" : "leg",
        side: i % 2 ? 1 : -1,
        root: r[i],
        end: [r[i][0] + (e.x - r[i][0]) * shown, r[i][1] + (e.y - r[i][1]) * shown],
        knee: knees[i] ? [r[i][0] + (knees[i].x - r[i][0]) * shown, r[i][1] + (knees[i].y - r[i][1]) * shown] : null,
      })),
    };
  }
  return {
    update,
    // Moving, not merely shown: a still hanging pose lets the page's loop sleep.
    active: () => Math.abs(extend - goal) > 0.001 || ends.some((e) => Math.abs(e.vx) + Math.abs(e.vy) > 0.5),
    shown: () => shown,
  };
}

// Draw the limbs behind the body: a soft two-part curve with a gentle bend, a mitten hand, a nub foot.
// `ink(alpha)` returns the stroke colour; `doubled` adds a second offset pencil line.
// `only(limb)` draws a subset: the legs behind the body and the arms in front, for folded arms.
export function drawDuhLimbs(ctx, rig, origin, { ink, width = DUH_LIMB.width, doubled = false, only = null, rim = null } = {}) {
  if (!rig || rig.shown < 0.02) return;
  ctx.save();
  ctx.lineCap = ctx.lineJoin = "round";
  for (const limb of rig.limbs) {
    if (only && !only(limb)) continue;
    const [rx, ry] = [limb.root[0] - origin[0], limb.root[1] - origin[1]],
      [ex, ey] = [limb.end[0] - origin[0], limb.end[1] - origin[1]];
    const dx = ex - rx,
      dy = ey - ry,
      len = Math.hypot(dx, dy) || 1;
    // Elbows and knees bend outward, more when the limb is short (a relaxed limb sags).
    const bend = (limb.kind === "arm" ? 0.2 : 0.14) * len * (1 - clamp(len / (limb.kind === "arm" ? DUH_LIMB.arm : DUH_LIMB.leg), 0, 1) * 0.55);
    const nx = (-dy / len) * limb.side * (dy < 0 ? -1 : 1),
      ny = (dx / len) * limb.side * (dy < 0 ? -1 : 1);
    const cx = (rx + ex) / 2 + nx * bend,
      cy = (ry + ey) / 2 + ny * bend;
    const knee = limb.knee ? [limb.knee[0] - origin[0], limb.knee[1] - origin[1]] : null;
    const passes = doubled
      ? [
          [0, 0, 1],
          [0.7, -0.5, 0.45],
        ]
      : [[0, 0, 1]];
    // A limb drawn over the body gets a pale rim first, so a dark arm still reads on a dark body.
    if (rim) passes.unshift([0, 0, 1, true]);
    for (const [ox, oy, a, edge] of passes) {
      ctx.strokeStyle = (edge ? rim : ink)(a * Math.min(1, rig.shown * 1.6));
      ctx.lineWidth = width * (0.65 + 0.35 * rig.shown) + (edge ? 1.6 : 0);
      ctx.beginPath();
      ctx.moveTo(rx + ox, ry + oy);
      if (knee) {
        // Thigh to a rounded knee, then the shin with a slight hang.
        ctx.quadraticCurveTo((rx + knee[0]) / 2 + ox, (ry + knee[1]) / 2 + 1 + oy, knee[0] + ox, knee[1] + oy);
        ctx.quadraticCurveTo((knee[0] + ex) / 2 + limb.side * 0.8 + ox, (knee[1] + ey) / 2 + oy, ex + ox, ey + oy);
      } else ctx.quadraticCurveTo(cx + ox, cy + oy, ex + ox, ey + oy);
      ctx.stroke();
    }
    ctx.fillStyle = ink(Math.min(1, rig.shown * 1.6));
    ctx.beginPath();
    if (knee) {
      ctx.arc(knee[0], knee[1], 1.9 * rig.shown, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
    }
    if (limb.kind === "arm") ctx.arc(ex, ey, 2.7 * rig.shown, 0, Math.PI * 2);
    else ctx.ellipse(ex + limb.side * 0.8, ey + 0.6, 3.6 * rig.shown, 2.2 * rig.shown, 0, 0, Math.PI * 2);
    ctx.fill();
    if (doubled) {
      ctx.strokeStyle = ink(0.5);
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }
  }
  ctx.restore();
}

// A walk that eases in and out: a short ramp up to a toddling speed, a cruise, a ramp down.
// Returns the duration and the fraction of the distance covered at time t.
export function walkProfile(distance, speed = 58, ramp = 0.35) {
  const D = Math.abs(distance),
    a = speed / ramp;
  let top = speed,
    rise = ramp;
  if (D < speed * ramp) {
    top = Math.sqrt(D * a);
    rise = top / a;
  }
  const cruise = top > 0 ? Math.max(0, (D - top * rise) / top) : 0,
    duration = 2 * rise + cruise;
  return {
    duration,
    speed: top,
    at(t) {
      t = clamp(t, 0, duration);
      if (!D) return 1;
      let d;
      if (t < rise) d = 0.5 * a * t * t;
      else if (t < rise + cruise) d = 0.5 * a * rise * rise + top * (t - rise);
      else d = D - 0.5 * a * (duration - t) ** 2;
      return clamp(d / D, 0, 1);
    },
  };
}
