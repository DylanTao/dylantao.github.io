import { clamp } from "./duh-motion.mjs";

// How Duh gets from one place to another (December 9, 2026). Sirui, December 8, about Duh: "sudden
// teleportation just feels kind of weird" ... "it can roll around or like fast walks there or fast jogs
// there in kind of funny, exaggerated animated motion". So every move between two places is a trip,
// planned here without the DOM: a short trip rolls (one whole turn, then a wobble), a longer one is a
// fast jog with a crouch before it and a bump at the stop that both grow with the distance, and a skid
// to end it; a trip whose straight way crosses words is hopped, a hop for every 170 px or so (longer, lower
// bounds on a long way, so a hop across a whole screen is not a slow one); a peek
// moves along the bottom edge half sunk, and rises out of it on arrival. Under reduced motion or a pause
// it is a short linear slide. The page caps elapsed time on the longer crossings,
// so even after a stall the body stays within one 22 px step.
export const DUH_TRAVEL = Object.freeze({
  maxSpeed: 430,
  // Only a long hop uses the spare headroom in a 16 ms frame. stepTrip also caps its time after a stall.
  crossingSpeed: 660,
  // Below rollUnder a trip rolls, at or above it a jog; one shorter than bounceUnder is a little bounce.
  rollUnder: 120,
  bounceUnder: 40,
  // The eyes go first.
  lead: 0.1,
  // A jog: its top speed grows with the distance; it gets up to speed in jogStart and skids for skid.
  jogSpeed: [260, 400],
  jogStart: 0.16,
  skid: 0.26,
  // The share of a stride a foot is on the ground: the rest of the time it is in the air.
  duty: 0.35,
  // A blocked way is hopped, one hop for about every hopEvery px; beyond hopFar each hop is longer by
  // hopStretch of the extra way, and three hops or more keep under hopFlat px high (less on a slant).
  hopEvery: 170,
  hopFar: 340,
  hopStretch: 0.15,
  hopFlat: 30,
  // A reduced-motion slide: linear, at least slideMin long, never more than frameStep px in a frame.
  slideSpeed: 1300,
  slideMin: 0.16,
  frameStep: 22,
  // Under reduced motion the peek's sink changes linearly over sinkRamp.
  sinkRamp: 0.18,
  // Rising out of the bottom edge into a peek.
  rise: 0.42,
  // How long the wobble, the skid's recoil and the feet coming home last after arriving.
  settle: 0.7,
});
const TAU = Math.PI * 2;
const quintic = (u) => u * u * u * (10 + u * (-15 + 6 * u));
const smooth = (u) => u * u * (3 - 2 * u);
const mix = (a, b, k) => a + (b - a) * k;
// The hips sit 9 px either side of the middle (DUH_LIMB.hip in duh-limbs.mjs).
const HIP = 9;

// A repeated animation timestamp samples the same pose. Keep the last derivatives
// so the next frame neither divides by zero nor accelerates from an artificial stop.
export function placeDuh(s, x, y, dt) {
  if (dt > 1e-4) {
    const vx = (x - s.x) / dt;
    const vy = (y - s.y) / dt;
    s.ax = clamp((vx - s.vx) / dt, -16000, 16000);
    s.ay = clamp((vy - s.vy) / dt, -16000, 16000);
    s.vx = vx;
    s.vy = vy;
  }
  s.x = x;
  s.y = y;
}

// A jog's distance over time: a quick start to top speed, a cruise, and a skid that brakes evenly to a stop.
export function jogProfile(distance) {
  const [low, high] = DUH_TRAVEL.jogSpeed;
  let v = clamp(200 + 0.4 * distance, low, high);
  const ta = DUH_TRAVEL.jogStart,
    ts = DUH_TRAVEL.skid;
  let cruise = distance - (v * ta) / 2 - (v * ts) / 2;
  if (cruise < 0) {
    v = distance / (ta / 2 + ts / 2);
    cruise = 0;
  }
  const tc = cruise / Math.max(v, 1e-6),
    T = ta + tc + ts,
    ramp = (v * ta) / 2;
  return {
    v,
    ta,
    tc,
    ts,
    T,
    skidFrom: ta + tc,
    dist(t) {
      t = clamp(t, 0, T);
      if (t < ta) return (0.5 * v * t * t) / ta;
      if (t < ta + tc) return ramp + v * (t - ta);
      const r = T - t;
      return distance - (0.5 * v * r * r) / ts;
    },
    speed(t) {
      t = clamp(t, 0, T);
      return t < ta ? (v * t) / ta : t < ta + tc ? v : (v * (T - t)) / ts;
    },
  };
}

// The share of the way covered u of the way through the move, for the styles that are a shape in u.
function shape(style, u) {
  if (style === "roll") return quintic(u);
  if (style === "scoot" || style === "rise") return smooth(u);
  // Popped up from below the edge: fast at first, slowing to its seat as if thrown up to it.
  if (style === "pop") return 1 - (1 - u) * (1 - u);
  return u;
}
// Which hop of a hopped trip u falls in, and how far through it.
function hopAt(trip, u) {
  const i = Math.min(trip.hops - 1, Math.floor(u * trip.hops));
  return { i, w: u * trip.hops - i };
}
// Test alternative bows of the *whole* path, once, against the cached line boxes.
// Keep inside the viewport. An already covered departure or a wall of ink
// has no clear bow, so that journey passes behind the obstacle.
export function clearDuhBow(from, to, blockers, bounds) {
  const dx = to.x - from.x,
    dy = to.y - from.y;
  const horizontal = Math.abs(dx) >= Math.abs(dy);
  const distance = Math.hypot(dx, dy);
  if (distance < 96 || distance > 900) return null;
  const near = blockers.filter(
    (r) =>
      r.left < Math.max(from.x, to.x) + 204 &&
      r.right > Math.min(from.x, to.x) - 204 &&
      r.top < Math.max(from.y, to.y) + 204 &&
      r.bottom > Math.min(from.y, to.y) - 204
  );
  const count = Math.ceil(distance / 10);
  for (const lift of [48, 72, 96, 120, 152]) {
    for (const sign of [-1, 1]) {
      const bow = horizontal ? [0, lift * sign] : [lift * sign, 0];
      let clear = true;
      for (let i = 0; i <= count && clear; i++) {
        const u = i / count,
          w = 4 * u * (1 - u);
        const x = from.x + u * dx + bow[0] * w,
          y = from.y + u * dy + bow[1] * w;
        clear =
          x >= bounds.left &&
          x <= bounds.right &&
          y >= bounds.top &&
          y <= bounds.bottom &&
          !near.some((r) => x + 43 > r.left && x - 43 < r.right && y + 49 > r.top && y - 49 < r.bottom);
      }
      if (clear) return bow;
    }
  }
  return null;
}

// Only when no route completely clears the type, pass *behind* it. Subtract
// each local obstacle from the remaining visible pieces of the 96 px drawing.
// A link and its line may overlap. Even-odd holes would reveal the link again.
// Clip the whole element, including the hit target, without measuring the DOM.
export function duhTravelClip(x, y, scale, obstacles, pad = 0, strideY = null) {
  // The canvas reaches past the 96px element for outstretched hands and feet.
  const edge = 96 + pad;
  const left = x - 48 * scale,
    top = y - 47 * scale;
  let visible = null;
  for (const r of obstacles) {
    const l = Math.floor((r.left - left - 1) / scale),
      t = Math.floor((r.top - top - 1) / scale);
    const h = Math.ceil((r.right - left + 1) / scale),
      b = Math.ceil((r.bottom - top + 1) / scale);
    if (l >= edge || t >= edge || h <= -pad || b <= -pad) continue;
    const next = [];
    for (const rect of visible || [[-pad, -pad, edge, edge]]) {
      const [x0, y0, x1, y1] = rect;
      if (l >= x1 || t >= y1 || h <= x0 || b <= y0) {
        next.push(rect);
        continue;
      }
      if (t > y0) next.push([x0, y0, x1, t]);
      if (b < y1) next.push([x0, b, x1, y1]);
      if (l > x0) next.push([x0, Math.max(t, y0), l, Math.min(b, y1)]);
      if (h < x1) next.push([h, Math.max(t, y0), x1, Math.min(b, y1)]);
    }
    if (!next.length) return "inset(50%)";
    visible = next;
  }
  // A stride raises the shell above the planted feet. If every opening
  // starts in the last 8 px of its 28 px lower half, only a fringe and
  // dangling legs would show. Preserve views past the sides and over the top.
  if (visible && strideY !== null && visible.every(([, top]) => top >= 47 + strideY + 20)) return "inset(50%)";
  return visible ? 'path("' + visible.map(([l, t, h, b]) => "M" + l + " " + t + "H" + h + "V" + b + "H" + l + "Z").join("") + '")' : "";
}

function place(trip, u) {
  const k = shape(trip.style, u);
  let arc = 0;
  if (trip.style === "hop") {
    const { w } = hopAt(trip, u);
    arc = 4 * trip.arc * w * (1 - w);
  }
  if (trip.bow) return { x: trip.from.x + trip.dx * k + trip.bow[0] * 4 * u * (1 - u), y: trip.from.y + trip.dy * k + trip.bow[1] * 4 * u * (1 - u) };
  return { x: trip.from.x + trip.dx * k, y: trip.from.y + trip.dy * k - arc };
}
// The fastest the body moves through a shape, in px per unit of u, so the move can be made long enough.
function fastest(trip) {
  let top = 0,
    last = place(trip, 0);
  const n = 600;
  for (let i = 1; i <= n; i++) {
    const p = place(trip, i / n);
    top = Math.max(top, Math.hypot(p.x - last.x, p.y - last.y) * n);
    last = p;
  }
  return top;
}

// Plan a trip from one place to another.
//   blocked: the straight way crosses words (or a control, or a picture) beyond the ones it is leaving;
//   sunk: it goes along the bottom edge half behind it (a peek to a peek), or rises out of it;
//   still: reduced motion or a pause;  enter: it comes onto the page from beyond its edge (no wind-up);
//   minPre: the least time before it sets off (to come up out of a peek first);  style: chosen outright.
export function planDuhTrip(
  from,
  to,
  { blocked = false, sunk = false, still = false, enter = false, minPre = 0, style = null, bow = null, brisk = false } = {}
) {
  const dx = to.x - from.x,
    dy = to.y - from.y,
    distance = Math.hypot(dx, dy);
  if (!style) {
    if (still) style = "slide";
    else if (sunk) style = Math.abs(dx) >= Math.abs(dy) ? "scoot" : "rise";
    else if (blocked || distance < DUH_TRAVEL.bounceUnder) style = "hop";
    else style = distance < DUH_TRAVEL.rollUnder ? "roll" : "jog";
  }
  // How big the gestures are: 0 for a step, 1 for a long way (600 px or more).
  const reach = clamp(distance / 600, 0, 1);
  const trip = {
    style,
    bow,
    from: { x: from.x, y: from.y },
    to: { x: to.x, y: to.y },
    dx,
    dy,
    distance,
    side: Math.sign(dx) || 1,
    // How much of the trip is sideways: a lean, a stride and a skid are sideways things.
    across: distance ? Math.abs(dx) / distance : 0,
    reach,
    lead: 0,
    windup: 0,
    move: 0,
    arc: 0,
    hops: 1,
    crouch: 0,
    landing: 0,
  };
  if (style === "slide") trip.move = Math.max(DUH_TRAVEL.slideMin, distance / DUH_TRAVEL.slideSpeed);
  else if (style === "roll") {
    trip.lead = DUH_TRAVEL.lead;
    trip.windup = 0.12;
    trip.crouch = 0.08 + 0.1 * reach;
    trip.move = clamp(0.36 + distance / 280, 0.42, 0.8);
    trip.landing = 1.3;
  } else if (style === "jog") {
    trip.lead = 0.12;
    trip.windup = 0.14;
    // The crouch before the dash grows with the distance; so does the bump at the stop.
    trip.crouch = 0.07 + 0.15 * reach;
    trip.profile = jogProfile(distance);
    trip.move = trip.profile.T;
    // Run covered per step: a longer, faster run takes longer strides.
    trip.step = clamp(24 + trip.profile.v * 0.03, 28, 36);
    trip.lift = 6 + 3 * reach;
    trip.landing = 1 + 2.2 * reach;
  } else if (style === "hop") {
    const bounce = distance < DUH_TRAVEL.bounceUnder;
    const every = DUH_TRAVEL.hopEvery + DUH_TRAVEL.hopStretch * Math.max(0, distance - DUH_TRAVEL.hopFar);
    trip.hops = bounce ? 1 : Math.max(1, Math.round(distance / every));
    const each = distance / trip.hops;
    trip.lead = bounce ? 0.04 : DUH_TRAVEL.lead;
    trip.windup = bounce ? 0.08 : 0.1 + 0.08 * reach;
    trip.crouch = bounce ? 0.08 : 0.1 + 0.12 * reach;
    // A sideways hop arcs higher than one straight up or down, where the arc only overshoots a little.
    // Three hops or more are low bounds, lower still on a slant, where the arc's rise adds to the way's own.
    const top = trip.hops > 2 ? Math.max(14, DUH_TRAVEL.hopFlat * trip.across) : 46;
    trip.arc = bounce ? 9 : clamp(12 + (Math.abs(dx) / trip.hops) * 0.2, 14, top);
    trip.move = bounce ? 0.3 : trip.hops * clamp(0.3 + each / 900, 0.32, 0.5);
    trip.landing = bounce ? 0.9 : 1.4 + 2 * reach;
  } else if (style === "pop") {
    trip.move = 0.3;
    trip.landing = 1.2;
  } else if (style === "scoot") trip.move = clamp(distance / 200, 0.3, 1.6);
  else if (style === "rise") {
    trip.move = DUH_TRAVEL.rise;
    trip.landing = 0.6;
  }
  if (bow) {
    trip.hops = 1;
    trip.arc = Math.max(0, -bow[1]);
  }
  if (enter) trip.lead = trip.windup = trip.crouch = 0;
  if (trip.lead + trip.windup < minPre) trip.lead = minPre - trip.windup;
  // No style moves faster than maxSpeed (the jog's own top speed is below it already; a slide is capped
  // per frame where it is stepped).
  if (style !== "jog" && style !== "slide" && distance > 0) {
    const crossing = brisk && style === "hop" && distance > 400;
    trip.move = Math.max(
      crossing ? trip.move * 0.8 : trip.move,
      (fastest(trip) * 1.01) / (crossing ? DUH_TRAVEL.crossingSpeed : DUH_TRAVEL.maxSpeed)
    );
  }
  trip.total = trip.lead + trip.windup + trip.move;
  return trip;
}

// Where the trip has the body t seconds after it began, and how it carries itself.
export function sampleDuhTrip(trip, t) {
  const out = {
    x: trip.from.x,
    y: trip.from.y,
    phase: "lead",
    u: 0,
    m: 0,
    squash: 0,
    tilt: 0,
    turn: 0,
    elevation: 0,
    run: 0,
    skid: 0,
    air: false,
    speed: 0,
    windup: 0,
    hop: 0,
    done: false,
  };
  if (t < trip.lead) return out;
  if (t < trip.lead + trip.windup) {
    // The crouch before it goes (and, before a dash, a lean back away from where it is going).
    const w = Math.sin((((t - trip.lead) / trip.windup) * Math.PI) / 2);
    out.phase = "windup";
    out.windup = w;
    out.squash = trip.crouch * w;
    if (trip.style === "jog") out.tilt = -trip.side * 0.1 * w * trip.across;
    return out;
  }
  const m = t - trip.lead - trip.windup,
    u = trip.move > 0 && m < trip.move - 1e-9 ? clamp(m / trip.move, 0, 1) : 1;
  out.phase = u >= 1 ? "done" : "move";
  out.u = u;
  out.m = m;
  out.windup = 1;
  out.done = u >= 1;
  let k = shape(trip.style, u);
  if (trip.style === "roll") {
    // One whole turn, carrying the face round with it, landing upright; the crouch lets go as it goes.
    out.turn = trip.side * TAU * k;
    out.squash = trip.crouch * (1 - smooth(clamp(m / 0.1, 0, 1)));
  } else if (trip.style === "jog") {
    const p = trip.profile,
      d = p.dist(m);
    k = trip.distance ? d / trip.distance : 1;
    out.speed = p.speed(m);
    out.skid = m > p.skidFrom ? clamp((m - p.skidFrom) / p.ts, 0, 1) : 0;
    // The legs run until the skid; then both feet are planted ahead and slide with it.
    out.run = Math.min(d, p.dist(p.skidFrom));
    const pace = out.speed / p.v,
      // Down as a foot lands, up between steps: twice a stride.
      bounce = Math.cos((TAU * out.run) / trip.step);
    // Leaning into the run, then back against the skid; flattened as a foot lands, stretched in between,
    // and low and braced in the skid. The skid's lean and brace come in over its first quarter.
    const lean = trip.side * trip.across,
      braced = smooth(clamp(out.skid / 0.3, 0, 1));
    const carried = lean * 0.15 * pace * (1 - braced) - lean * 0.24 * smooth(clamp(out.skid / 0.4, 0, 1));
    // Out of the wind-up's lean back into the run's lean forward.
    out.tilt = mix(-lean * 0.1, carried, smooth(clamp(m / 0.12, 0, 1)));
    const running = 0.05 * bounce * pace * (1 - braced) + (0.05 * (1 - out.skid) + 0.02) * braced;
    out.squash = mix(trip.crouch, running, smooth(clamp(m / 0.12, 0, 1)));
  } else if (trip.style === "hop") {
    const { i, w } = hopAt(trip, u);
    out.hop = i;
    out.elevation = 4 * trip.arc * w * (1 - w);
    out.air = w > 0 && w < 1;
    // Flattened where it touches down between hops, stretched a little in the air.
    const touch = Math.min(w, 1 - w),
      hopSquash = touch < 0.1 ? 0.12 * (1 - touch / 0.1) : -0.08 * Math.sin((Math.PI * (w - 0.1)) / 0.8);
    out.squash = mix(trip.crouch, hopSquash, smooth(clamp(m / 0.06, 0, 1)));
    out.tilt = trip.side * 0.2 * Math.sin(w * Math.PI) * trip.across;
  } else if (trip.style === "pop") {
    // Stretched as it comes up, round again at the top.
    out.squash = -0.12 * (1 - u);
    out.air = u < 1;
  } else if (trip.style === "scoot") {
    // A shuffle along the edge: a waddle for every 40 px.
    out.tilt = 0.09 * Math.sin(u * Math.PI * 2 * Math.max(1, Math.round(trip.distance / 40)));
  }
  out.x = trip.from.x + trip.dx * k;
  out.y = trip.from.y + trip.dy * k - out.elevation;
  if (trip.bow) Object.assign(out, place(trip, u));
  return out;
}

// The moment after it arrives: a roll wobbles on the spot, a jog's lean back from the skid springs past
// upright and settles while its feet come home; tau is the time since it arrived.
export function duhArrival(trip, tau) {
  if (!trip || tau < 0 || tau > DUH_TRAVEL.settle) return null;
  if (trip.style === "roll") return { tilt: trip.side * 0.26 * Math.sin(tau * 14) * Math.exp(-tau * 6), stance: 0 };
  if (trip.style === "jog")
    return {
      tilt: -trip.side * 0.24 * trip.across * Math.cos(tau * 11) * Math.exp(-tau * 7),
      stance: 1 - smooth(clamp(tau / 0.3, 0, 1)),
    };
  if (trip.style === "hop" || trip.style === "pop") return { tilt: 0, stance: 1 - smooth(clamp(tau / 0.22, 0, 1)) };
  return null;
}

// A jog's feet and the body's bob, from a sample: each foot relative to the point on the ground under
// the body (x across, lift up). A foot is on the ground for duty of its stride, moving back exactly as
// fast as the body goes forward (so on the page it stays put), then swings forward through the air;
// the two feet are half a stride apart, so between steps both are up. Before the run the feet go from
// standing into the stride; in the skid both are planted ahead of the body and slide with it.
export function duhJogLegs(trip, sample) {
  const duty = DUH_TRAVEL.duty,
    reach = duty * trip.step,
    dir = trip.side * trip.across;
  const into = sample.phase === "windup" || sample.phase === "lead" ? smooth(sample.windup) : 1;
  const skid = smooth(clamp(sample.skid / 0.3, 0, 1));
  let weight = 0;
  const feet = [0, 0.5].map((offset, i) => {
    const c = (sample.run / (2 * trip.step) + offset) % 1;
    let x, up;
    if (c < duty) {
      x = reach - (c / duty) * 2 * reach;
      up = 0;
      weight = Math.max(weight, Math.sin((Math.PI * c) / duty));
    } else {
      const w = (c - duty) / (1 - duty);
      x = -reach + 2 * reach * smooth(w);
      up = Math.sin(Math.PI * w) * trip.lift;
    }
    const home = i ? HIP : -HIP;
    const stride = home + x * dir * into,
      lifted = up * into * (1 - skid),
      ahead = home + dir * 10;
    return { x: stride + (ahead - stride) * skid, lift: lifted, planted: lifted < 0.01 };
  });
  // Up in the air between steps, down as a foot takes the weight; low and braced in the skid.
  const bob = (-3 + 5 * weight) * into * (1 - skid) + 2.5 * skid;
  // The arms pump against the legs.
  const pump = Math.sin((TAU * sample.run) / (2 * trip.step)) * into * (1 - skid);
  return { feet, bob, skid, pump };
}

// The stance its feet keep while the skid's recoil settles: the skid's feet, coming home to their place.
export function duhSkidStance(trip, share) {
  return [-HIP, HIP].map((x) => ({ x: x + trip.side * trip.across * 10 * share, lift: 0 }));
}
