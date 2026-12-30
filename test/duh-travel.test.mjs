import test from "node:test";
import assert from "node:assert/strict";
import {
  clearDuhBow,
  duhTravelClip,
  planDuhTrip,
  sampleDuhTrip,
  duhArrival,
  duhJogLegs,
  jogProfile,
  DUH_TRAVEL,
} from "../assets/js/companion/duh-travel.mjs";

const from = { x: 400, y: 500 };
const toward = (d, angle) => ({ x: from.x + d * Math.cos(angle), y: from.y + d * Math.sin(angle) });
const DISTANCES = [8, 30, 60, 110, 125, 260, 480, 760, 1300];
const ANGLES = [0, 0.6, Math.PI / 2, 2.4, Math.PI, -1.1];
const OPTIONS = [{}, { blocked: true }, { sunk: true }, { still: true }, { style: "roll" }, { style: "pop" }, { enter: true }, { minPre: 0.2 }];

function* trips() {
  for (const options of OPTIONS)
    for (const d of DISTANCES) for (const angle of ANGLES) yield { trip: planDuhTrip(from, toward(d, angle), options), d, angle, options };
}

test("trip: no frame of any trip, even the longest Duh steps (50 ms), carries it more than 22 px", () => {
  for (const { trip, d, options } of trips()) {
    // A slide is capped per frame where the page steps it (DUH_TRAVEL.frameStep).
    if (trip.style === "slide") continue;
    let worst = 0;
    for (let t = 0; t <= trip.total + 0.1; t += 0.005) {
      const a = sampleDuhTrip(trip, t),
        b = sampleDuhTrip(trip, t + 0.05);
      worst = Math.max(worst, Math.hypot(b.x - a.x, b.y - a.y));
    }
    assert.ok(worst <= 22, `${trip.style} over ${d} px (${JSON.stringify(options)}) moved ${worst.toFixed(1)} px in 50 ms`);
  }
});

test("trip: it sets off from where it is and arrives exactly at its seat", () => {
  for (const { trip, d, angle } of trips()) {
    const start = sampleDuhTrip(trip, 0),
      end = sampleDuhTrip(trip, trip.total),
      after = sampleDuhTrip(trip, trip.total + 5),
      to = toward(d, angle);
    assert.ok(Math.hypot(start.x - from.x, start.y - from.y) < 1e-9, `${trip.style} did not start in place`);
    assert.ok(end.done && after.done, `${trip.style} over ${d} px is not done at its total`);
    assert.ok(Math.hypot(end.x - to.x, end.y - to.y) < 1e-6, `${trip.style} over ${d} px ended ${end.x},${end.y}`);
  }
});

test("trip: a short way rolls, a longer one is a jog, a blocked way is hopped, reduced motion slides", () => {
  assert.equal(planDuhTrip(from, toward(30, 0)).style, "hop");
  assert.equal(planDuhTrip(from, toward(30, 0)).hops, 1);
  assert.equal(planDuhTrip(from, toward(80, 0.5)).style, "roll");
  assert.equal(planDuhTrip(from, toward(DUH_TRAVEL.rollUnder, 2)).style, "jog");
  assert.equal(planDuhTrip(from, toward(400, 0)).style, "jog");
  assert.equal(planDuhTrip(from, toward(80, 0), { blocked: true }).style, "hop");
  assert.equal(planDuhTrip(from, toward(400, 0), { still: true }).style, "slide");
  assert.equal(planDuhTrip(from, toward(300, 0), { sunk: true }).style, "scoot");
  assert.equal(planDuhTrip(from, toward(60, -Math.PI / 2), { sunk: true }).style, "rise");
  // Coming onto the page it sets off at once.
  const entering = planDuhTrip(from, toward(200, 0), { enter: true });
  assert.equal(entering.lead + entering.windup, 0);
  // Out of a peek it waits for its sink to come up.
  const unsinking = planDuhTrip(from, toward(30, 0), { minPre: 0.2 });
  assert.ok(unsinking.lead + unsinking.windup >= 0.2 - 1e-9);
});

test("jog: the crouch before it and the bump at the stop grow with the distance, and the stop is a skid", () => {
  const trips = [130, 300, 600, 900].map((d) => planDuhTrip(from, toward(d, 0)));
  for (let i = 1; i < trips.length; i++) {
    assert.ok(trips[i].crouch >= trips[i - 1].crouch, "crouch grows");
    assert.ok(trips[i].landing >= trips[i - 1].landing, "landing grows");
    assert.ok(trips[i].profile.v >= trips[i - 1].profile.v, "top speed grows");
  }
  assert.ok(trips.at(-1).crouch > trips[0].crouch * 2);
  for (const side of [1, -1]) {
    const trip = planDuhTrip(from, toward(500, side > 0 ? 0 : Math.PI));
    const p = trip.profile;
    // Leaning into the run, then back against the skid; the skid brakes evenly to a stop.
    const running = sampleDuhTrip(trip, trip.lead + trip.windup + p.ta + p.tc / 2),
      skidding = sampleDuhTrip(trip, trip.total - 0.02);
    assert.ok(running.tilt * side > 0.1, `leans into the run: ${running.tilt}`);
    assert.ok(skidding.tilt * side < -0.15, `leans back in the skid: ${skidding.tilt}`);
    assert.ok(skidding.skid > 0.9 && skidding.speed < 40);
    // The lean after the skid springs on from where the skid left it.
    assert.ok(Math.abs(duhArrival(trip, 0).tilt - sampleDuhTrip(trip, trip.total).tilt) < 1e-6);
  }
  const profile = jogProfile(500);
  assert.ok(Math.abs(profile.dist(profile.T) - 500) < 1e-9);
  assert.ok(profile.v <= DUH_TRAVEL.jogSpeed[1] && profile.v >= DUH_TRAVEL.jogSpeed[0]);
});

test("jog: a planted foot stays where it was put while the body runs past it", () => {
  for (const angle of [0, Math.PI, 0.5]) {
    const trip = planDuhTrip(from, toward(520, angle));
    let previous = null,
      slip = 0,
      planted = 0,
      lifted = 0;
    for (let t = trip.lead + trip.windup; t < trip.total; t += 1 / 240) {
      const p = sampleDuhTrip(trip, t),
        legs = duhJogLegs(trip, p);
      const feet = legs.feet.map((f) => ({ x: p.x + f.x, planted: f.planted, lift: f.lift }));
      if (previous && p.skid === 0)
        feet.forEach((f, i) => {
          if (f.planted && previous[i].planted) slip = Math.max(slip, Math.abs(f.x - previous[i].x));
        });
      planted += feet.filter((f) => f.planted).length;
      lifted = Math.max(lifted, ...feet.map((f) => f.lift));
      previous = feet;
    }
    assert.ok(slip < 0.05, `a planted foot slid ${slip} px`);
    assert.ok(planted > 0 && lifted > 5, "it runs on its feet, lifting them");
  }
});

test("roll: one whole turn with the face carried round, landing upright and wobbling to a stop", () => {
  const trip = planDuhTrip(from, toward(90, Math.PI));
  assert.equal(trip.style, "roll");
  const end = sampleDuhTrip(trip, trip.total);
  assert.ok(Math.abs(Math.abs(end.turn) - Math.PI * 2) < 1e-9 && end.turn < 0, `turn ${end.turn}`);
  const wobble = duhArrival(trip, 0.12);
  assert.ok(Math.abs(wobble.tilt) > 0.05);
  assert.equal(duhArrival(trip, DUH_TRAVEL.settle + 0.01), null);
  assert.ok(Math.abs(duhArrival(trip, 0).tilt) < 1e-9, "the wobble starts upright");
});

test("hop: a hop for about every 170 px, touching down between, and only arcing in the air", () => {
  const trip = planDuhTrip(from, toward(520, 0), { blocked: true });
  assert.equal(trip.style, "hop");
  assert.equal(trip.hops, 3);
  const start = trip.lead + trip.windup;
  for (let i = 1; i < trip.hops; i++) {
    const p = sampleDuhTrip(trip, start + (trip.move * i) / trip.hops);
    assert.ok(p.elevation < 0.5, `touches down between hops: ${p.elevation}`);
  }
  const top = sampleDuhTrip(trip, start + trip.move / (2 * trip.hops));
  assert.ok(top.elevation > 20 && top.air);
  // Across a whole screen (a window shrunk from 1440 to 480): fewer, longer, lower bounds, lower still on a
  // slant, and over in about 3 s.
  const far = planDuhTrip(from, toward(985, 0), { blocked: true });
  assert.equal(far.hops, 4);
  assert.ok(far.arc <= DUH_TRAVEL.hopFlat);
  assert.ok(far.total < 3, `a long hopped way takes ${far.total.toFixed(2)} s`);
  const slant = planDuhTrip(from, toward(985, -0.78), { blocked: true });
  assert.ok(slant.arc < far.arc);
  assert.ok(slant.total < 3.4, `a long hopped slant takes ${slant.total.toFixed(2)} s`);
});

test("slide: a reduced-motion trip is linear and at least slideMin long", () => {
  const trip = planDuhTrip(from, toward(400, 0.3), { still: true });
  assert.equal(trip.style, "slide");
  assert.equal(trip.lead + trip.windup, 0);
  assert.ok(trip.move >= DUH_TRAVEL.slideMin);
  const short = planDuhTrip(from, toward(10, 0), { still: true });
  assert.equal(short.move, DUH_TRAVEL.slideMin);
  const quarter = sampleDuhTrip(trip, trip.move / 4),
    half = sampleDuhTrip(trip, trip.move / 2);
  assert.ok(Math.abs(Math.hypot(half.x - from.x, half.y - from.y) - 2 * Math.hypot(quarter.x - from.x, quarter.y - from.y)) < 1e-9);
});

test("trip: the squash and the lean change smoothly, with no pop from one frame to the next", () => {
  for (const { trip } of trips()) {
    let last = sampleDuhTrip(trip, 0);
    for (let t = 0.002; t <= trip.total; t += 0.002) {
      const p = sampleDuhTrip(trip, t);
      assert.ok(Math.abs(p.squash - last.squash) < 0.03, `${trip.style}: squash ${last.squash} -> ${p.squash} at ${t}`);
      assert.ok(Math.abs(p.tilt - last.tilt) < 0.03, `${trip.style}: tilt ${last.tilt} -> ${p.tilt} at ${t}`);
      last = p;
    }
  }
});

test("cross a short caption by a single clear bow and reverse it without clipping a second line", () => {
  const to = toward(320, 0),
    bounds = { left: 0, top: 0, right: 1000, bottom: 1000 };
  const line = { left: 520, right: 600, top: 484, bottom: 516 };
  const above = { left: 510, right: 610, top: 330, bottom: 456 };
  for (const walls of [[line], [line, above]]) {
    const bow = clearDuhBow(from, to, walls, bounds);
    assert.ok(bow);
    assert.equal(Math.sign(bow[1]), walls.length === 1 ? -1 : 1);
    const trip = planDuhTrip(from, to, { blocked: true, bow });
    for (let t = 0; t < trip.total; t += 0.005) {
      const p = sampleDuhTrip(trip, t);
      assert.ok(!walls.some((r) => p.x + 38 > r.left && p.x - 38 < r.right && p.y + 41 > r.top && p.y - 41 < r.bottom));
    }
    const end = sampleDuhTrip(trip, trip.total);
    assert.deepEqual([end.x, end.y], [to.x, to.y]);
  }
  assert.equal(clearDuhBow(from, to, [{ ...line, top: 0, bottom: 1000 }], bounds), null);
});

test("behind a wall of ink, overlapping link and caption rectangles never reopen a hole", () => {
  const body = { left: 0, top: 0, right: 96, bottom: 96 };
  const walls = [
    { left: 20, right: 70, top: 12, bottom: 36 },
    { left: 32, right: 82, top: 22, bottom: 38 },
  ];
  assert.equal(duhTravelClip(48, 47, 1, []), "");
  assert.equal(duhTravelClip(48, 47, 1, [body]), "inset(50%)");
  assert.match(duhTravelClip(48, 47, 1, [{ ...body, left: -20, right: -8 }], 16), /M-7 0H112|M-7 -1H112/);
  for (const k of [0.68, 1]) {
    const clip = duhTravelClip(48, 47, k, walls);
    const pieces = [...clip.matchAll(/M(\d+) (\d+)H(\d+)V(\d+)H\d+Z/g)].map((m) => m.slice(1).map(Number));
    assert.ok(pieces.length);
    for (let y = 0; y < 96; y++)
      for (let x = 0; x < 96; x++) {
        const count = pieces.filter(([l, t, h, b]) => x >= l && x < h && y >= t && y < b).length;
        assert.ok(count <= 1);
        const px = 48 + (x - 48) * k,
          py = 47 + (y - 47) * k;
        if (walls.some((r) => px >= r.left && px < r.right && py >= r.top && py < r.bottom)) assert.equal(count, 0);
        if (py > 48) assert.equal(count, 1);
      }
  }
});

test("a raised body behind a panel leaves no pair of feet, but a peeking face stays visible", () => {
  for (const k of [0.68, 0.78, 1]) {
    const x = 240.5,
      y = 488.5;
    const panel = { left: 15, right: 753, top: 280, bottom: y + 14 * k };
    const clip = (blocks, offset) => duhTravelClip(x, y, k, blocks, 16, offset);
    assert.equal(clip([panel], -11), "inset(50%)");
    assert.equal(
      clip(
        [
          { ...panel, right: x + 1 },
          { ...panel, left: x - 1 },
        ],
        -11
      ),
      "inset(50%)"
    );
    assert.match(clip([panel], 0), /^path/);
    assert.match(clip([{ ...panel, bottom: y - 11 * k }], -11), /^path/);
    assert.match(clip([{ ...panel, left: x }], -11), /^path/);
    assert.match(clip([{ ...panel, top: y }], -11), /^path/);
    assert.equal(clip([panel], undefined), clip([panel], 0));
    assert.equal(clip([], -11), "");
  }
});

test("longer hops arrive sooner at a normal cadence and retain the 22 px ceiling after a stall", () => {
  for (const angle of [0, 0.74, -0.9]) {
    const to = toward(985, angle);
    const trip = planDuhTrip(from, to, { blocked: true, brisk: true });
    assert.ok(trip.total < 2.3, trip.total);
    let previous = from;
    for (let i = 0, t = 0; t < trip.total; i++) {
      t += Math.min(i % 3 === 0 ? 0.05 : 1 / 60, DUH_TRAVEL.frameStep / DUH_TRAVEL.crossingSpeed);
      const p = sampleDuhTrip(trip, t);
      assert.ok(Math.hypot(p.x - previous.x, p.y - previous.y) <= 22);
      previous = p;
    }
  }
});
