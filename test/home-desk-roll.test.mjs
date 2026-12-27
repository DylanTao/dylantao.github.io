import assert from "node:assert/strict";
import test from "node:test";
import { createIce } from "../assets/js/home-desk/ice.mjs";
import { deskRoll } from "../assets/js/home-desk/duh-roll.mjs";

const patch = { x: 0, z: 85, plane: 0.95, rise: 0.47, radius: 54, left: -180, right: 110, front: 144 };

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
        ([x, z, r, dx, dz]) =>
          x >= patch.left &&
          x <= patch.right &&
          z >= 0 &&
          z <= patch.front &&
          Math.hypot(x, z) >= patch.radius * 0.85 + r - 1e-5 &&
          Math.hypot(dx, dz) <= 610.001
      )
    );
    assert.deepEqual(result.drops, []);
    assert.ok(result.poses.every((p) => !p.shake && !p.wet));
  }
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
