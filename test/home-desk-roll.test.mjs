import assert from "node:assert/strict";
import test from "node:test";
import { createIce } from "../assets/js/home-desk/ice.mjs";
import { deskRoll } from "../assets/js/home-desk/duh-roll.mjs";
import { OUTLINE } from "../assets/js/home-desk/mug.mjs";
import { FORM } from "../assets/js/home-desk/mug-physics.mjs";

const patch = { x: 0, z: 85, plane: 0.95, rise: 0.47, radius: 54, left: -180, right: 110, front: 144, outline: OUTLINE };

// Independently check the nearest point on every strip of the actual lathe.
function clearance(x, y, z, radius) {
  const distance = Math.hypot(x, z);
  let gap = Infinity;
  for (let i = 1; i < OUTLINE.length; i++) {
    const [r, h] = OUTLINE[i - 1];
    const dx = distance - r * patch.radius,
      dy = y - h * patch.radius;
    const a = (OUTLINE[i][0] - r) * patch.radius,
      b = (OUTLINE[i][1] - h) * patch.radius;
    const t = Math.min(1, Math.max(0, (dx * a + dy * b) / (a * a + b * b)));
    gap = Math.min(gap, Math.hypot(dx - t * a, dy - t * b) - radius);
  }
  return gap;
}

function toss(options = {}, wet = true) {
  const result = { poses: [], page: [], contacts: [], drops: [], returns: 0, drains: 0 };
  const trip = deskRoll(
    {
      home: { x: 150, y: 334 },
      from: { x: -55, y: 66 },
      vx: 390,
      vy: 70,
      ...options,
      page(state, x, y, scale) {
        result.page.push({ state, x, y, scale });
      },
      finish() {
        result.returns++;
      },
    },
    patch,
    {
      pose(p) {
        if (p) result.poses.push(p);
      },
      contact(...args) {
        result.contacts.push(args);
        return { wet, hit: false, picked: wet ? 6 : 0 };
      },
      flick(x, z, r, index) {
        result.drops.push(index);
      },
      drain() {
        result.drains++;
      },
    }
  );
  return { trip, result };
}

function run(hz, options, wet) {
  const { trip, result } = toss(options, wet);
  for (let i = 0; i < 4 * hz; i++) trip.tick(1 / hz);
  return result;
}

test("Duh crosses the same desk cells at 30, 60 and 144 Hz and returns to the pickup point", () => {
  const ref = run(60);
  for (const hz of [30, 144]) {
    const r = run(hz);
    assert.deepEqual(r.contacts, ref.contacts);
    assert.equal(r.contacts.filter((c) => c[5] > 0).length, 1);
    assert.ok(r.poses.some((p) => p.roll > 1));
    assert.ok(r.poses.some((p) => p.wet > 0 && Math.abs(p.shake) > 0.5));
    assert.deepEqual(r.drops, [0, 1, 2, 3, 4, 5, 6, 7, 8]);
    assert.equal(r.returns, 1);
    assert.equal(r.drains, 1);
    assert.deepEqual(r.page.at(-1), { state: "return", x: 150, y: 334, scale: 1 });
  }
});

test("a dry roll keeps its incoming direction, clears the mug and never sheds liquid", () => {
  for (const vx of [-1700, 1700]) {
    const result = run(60, { from: { x: 0, y: 0 }, vx, vy: 20 }, false);
    assert.equal(Math.sign(result.contacts[0][3]), Math.sign(vx));
    assert.ok(
      result.contacts.every(
        ([x, z, r, dx, dz, , lift]) =>
          x >= patch.left && x <= patch.right && z >= 0 && z <= patch.front && clearance(x, r + lift, z, r) >= -1e-5 && Math.hypot(dx, dz) <= 610.001
      )
    );
    assert.deepEqual(result.drops, []);
    assert.ok(result.poses.every((p) => !p.shake && !p.wet));
  }
});

test("the shell just touches the rounded barrel, including the bounce and a grazing approach", () => {
  for (const options of [
    { from: { x: 0, y: 0 }, vx: 0, vy: -280 },
    { from: { x: 11, y: 48 }, vx: 147, vy: -485 },
  ]) {
    const ref = run(60, options, false);
    const [x, z, r, vx, vz] = ref.contacts[0];
    assert.ok(Math.abs(clearance(x, r, z, r)) < 1e-6, "no invisible gap at touchdown");
    for (const [height, width] of FORM.outer) {
      assert.ok(Math.hypot(Math.hypot(x, z) - width * patch.radius, r - height * patch.radius) >= r);
    }
    const tangent = (dx, dz) => (dx * z - dz * x) / Math.hypot(x, z);
    assert.ok(Math.abs(tangent(options.vx, options.vy / patch.plane) - tangent(vx, vz)) < 1e-6);
    for (const hz of [30, 60, 144]) {
      const result = run(hz, options, false);
      assert.deepEqual(result.contacts, ref.contacts);
      assert.ok(result.poses.some((p) => p.y > p.radius));
      for (const p of result.poses) assert.ok(clearance(p.x, p.y, p.z, p.radius) >= -1e-6);
    }
  }
});

test("an ice reaction against a narrow edge keeps the shell outside the mug during the hop", () => {
  const narrow = { ...patch, right: 69 };
  let samples = 0;
  const trip = deskRoll({ home: { x: 0, y: 0 }, from: { x: 51, y: 5 }, vx: 0, vy: 280, page() {}, finish() {} }, narrow, {
    contact(x, z) {
      return { picked: 0, reaction: { x: 47 - x, z: 7 - z } };
    },
    pose(p) {
      samples++;
      assert.ok(p.x <= narrow.right - 0.75 * p.radius && p.z <= narrow.front - 0.75 * p.radius);
      assert.ok(clearance(p.x, p.y, p.z, p.radius) >= -1e-6);
    },
  });
  for (let i = 0; i < 20; i++) trip.tick(1 / 60);
  assert.ok(samples >= 12);
});

test("a side throw catches the low return of the handle and passes under its high end", () => {
  const ring = { x: 1.28 * patch.radius, y: 0.75 * patch.radius, radius: 0.095 * patch.radius * 1.08 };
  function nearHandle(handleRings) {
    let first;
    const trip = deskRoll(
      { home: { x: 0, y: 0 }, from: { x: 75, y: 0 }, vx: 0, vy: -235, page() {}, finish() {} },
      { ...patch, handleRings },
      {
        contact(x, z, r, vx, vz) {
          first ??= { x, z, r, vz };
          return { picked: 0 };
        },
        pose() {},
      }
    );
    trip.tick(0.1);
    return first;
  }
  const { x, z, r, vz } = nearHandle([ring]);
  assert.ok(vz > 0);
  assert.ok(Math.abs(Math.hypot(x - ring.x, z, r - ring.y) - r - ring.radius) < 1e-6);
  assert.deepEqual(nearHandle([{ ...ring, y: 1.63 * patch.radius }]), nearHandle([]));
});

test("a still visit samples the wet patch once and an interrupted trip drains only once", () => {
  for (const still of [false, true]) {
    const { trip, result } = toss({ still, guided: true });
    for (let i = 0; i < 30; i++) trip.tick(1 / 60);
    assert.ok(result.poses.length);
    if (still) {
      assert.equal(result.poses.length, 1);
      assert.equal(result.page[0].state, "wet");
      assert.deepEqual(result.contacts[0].slice(0, 2), [patch.x, patch.z]);
    }
    trip.finish();
    trip.finish();
    trip.tick(5);
    assert.equal(result.returns, 1);
    assert.equal(result.drains, 1);
    assert.deepEqual(result.drops, []);
  }
});

test("a pinned corner keeps the resting shell clear until the cube stops turning", () => {
  const replay = (hz) => {
    const ice = createIce();
    const surface = { bounds: { ...patch, back: -65 }, isPaper: () => false, at: () => 0 };
    const cup = patch.radius;
    // Interpolate the straight sections of the actual lathe beneath the belly.
    ice.setCup(
      {
        x: 0,
        z: 0,
        bottom: 0,
        radius: cup,
        radiusAt(y) {
          let i = 3;
          while (OUTLINE[i][1] * cup < y) i++;
          const [r0, h0] = OUTLINE[i - 1],
            [r1, h1] = OUTLINE[i];
          return cup * (r0 + (r1 - r0) * ((y / cup - h0) / (h1 - h0)));
        },
      },
      surface
    );
    ice.release({ x: -2, y: 7, z: 69, size: 14 });
    ice.step(2, surface);
    const piece = ice.pieces[0];
    let debt = 0,
      rests = 0,
      pickupAfterStop = false,
      final;
    const trip = deskRoll({ home: { x: 150, y: 334 }, from: { x: 0, y: 105 }, vx: 0, vy: -170, page() {}, finish() {} }, patch, {
      advance(dt, waitForContact) {
        debt += dt;
        if (!waitForContact) {
          ice.step(debt, surface);
          debt = 0;
        }
      },
      contact(x, z, r, vx, vz, impact, hop) {
        if (rests) pickupAfterStop = true;
        const reaction = {};
        ice.strike(x, z, r, vx, vz, reaction, hop);
        return { reaction, picked: 0 };
      },
      brace(x, z, r, hop) {
        rests++;
        const reaction = {};
        ice.strike(x, z, r, 0, 0, reaction, hop);
        return reaction;
      },
      pose(p) {
        if (!p) return;
        const { x, y, z, radius } = p;
        const c = Math.cos(piece.ry),
          s = Math.sin(piece.ry);
        const dx = x - piece.x,
          dz = z - piece.z;
        const gaps = [dx * c - dz * s, dx * s + dz * c, y - piece.y].map((v) => Math.max(0, Math.abs(v) - piece.size / 2));
        assert.ok(Math.hypot(...gaps) >= radius - 1e-6, `${hz} Hz shell inside ice`);
        assert.ok(clearance(x, y, z, radius) >= -1e-6);
        final = [x, z, piece.x, piece.z, piece.ry];
      },
      drain() {},
    });
    for (let i = 0; i < 2 * hz; i++) trip.tick(1 / hz);
    assert.ok(rests > 20 && final);
    assert.equal(pickupAfterStop, false);
    assert.equal(debt, 0);
    assert.equal(ice.measure().remaining, ice.measure().released);
    return final;
  };
  const ref = replay(60);
  for (const hz of [20, 30, 120, 144]) {
    replay(hz).forEach((v, k) => assert.ok(Math.abs(v - ref[k]) < 1e-5, `${hz} Hz: ${v} vs ${ref[k]}`));
  }
});

test("losing lateral speed to a solid doesn't cancel the landing hop", () => {
  const heights = [];
  const trip = deskRoll({ home: { x: 0, y: 330 }, from: { x: 0, y: 94 }, vx: 200, vy: 0, page() {}, finish() {} }, patch, {
    contact(x, z, r, vx, vz) {
      return { picked: 0, reaction: { vx: -vx, vz: -vz } };
    },
    pose(p) {
      if (p) heights.push(p.y - p.radius);
    },
    drain() {},
  });
  for (let i = 0; i < 25; i++) trip.tick(1 / 60);
  assert.ok(Math.max(...heights) > 2);
  assert.equal(heights.at(-1), 0);
});

test("Duh transfers the incoming velocity at the front lip before reversing", () => {
  const { contacts } = run(60, { from: { x: 50, y: 100 }, vx: 0, vy: 590 }, false);
  const index = contacts.findIndex(([, z, r]) => Math.abs(z - (patch.front - 0.75 * r)) < 1e-6);
  assert.ok(index > 0);
  assert.ok(contacts[index][4] > 0 && contacts[index + 1][4] < 0);
});

test("real solids receive only the time after impact at 20, 30, 60 and 144 Hz", () => {
  function replay(hz, pearl) {
    const ice = createIce();
    const surface = { bounds: { ...patch, back: -65 }, isPaper: () => false, at: () => 0 };
    ice.release({ x: 0, y: 28, z: 86, size: pearl ? 8 : 14, pearl });
    ice.step(2, surface);
    const piece = ice.pieces[0];
    piece.ry = 0;
    let elapsed = 0,
      hitTime = 0;
    const trip = deskRoll({ home: { x: 150, y: 334 }, from: { x: -55, y: 66 }, vx: 480, vy: 70, page() {}, finish() {} }, patch, {
      advance(dt) {
        elapsed += dt;
        ice.step(dt, surface);
      },
      contact(x, z, r, vx, vz, impact, hop) {
        const reaction = {};
        const hit = ice.strike(x, z, r, vx, vz, reaction, hop);
        if (hit) hitTime = elapsed;
        return { reaction, hit, picked: 0, wet: false };
      },
      pose() {},
      flick() {},
      drain() {},
    });
    let time = 0;
    function through(until) {
      while (time < until - 1e-10) {
        const dt = Math.min(until - time, 1 / hz);
        trip.tick(dt);
        time += dt;
      }
      assert.ok(Math.abs(elapsed - until) < 1e-8, "every second advanced exactly once");
    }
    through(0.3);
    assert.ok(hitTime > 0 && piece.x > 25 && piece.vx > 100);
    const sample = [hitTime, piece.x, piece.z, piece.vx, piece.vz, piece.ry];
    through(1.25);
    const state = ice.measure(),
      stats = pearl ? state.pearls : state;
    assert.equal(stats.impacts, 1);
    assert.equal(stats.fallen, 1);
    assert.equal(state.released, state.remaining + state.lost + state.melted);
    return sample;
  }
  for (const pearl of [false, true]) {
    const ref = replay(60, pearl);
    for (const hz of [20, 30, 144]) {
      const sample = replay(hz, pearl);
      sample.forEach((v, k) => assert.ok(Math.abs(v - ref[k]) < 1e-6, `${hz} Hz: ${v} vs ${ref[k]}`));
    }
  }
});
