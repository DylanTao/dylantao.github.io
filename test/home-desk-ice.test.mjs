import test from "node:test";
import assert from "node:assert/strict";
import { createIce } from "../assets/js/home-desk/ice.mjs";
import { createSpill } from "../assets/js/home-desk/spill.mjs";

const desk = {
  bounds: { left: -180, right: 180, back: -145, front: 140 },
  walls: [],
  at: () => 0,
  isPaper: () => false,
};
const cube = { x: 0, y: 105, z: 0, vx: 110, vy: -26, vz: 0, size: 12 };
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);

test("a released cube tumbles, bounces and comes to rest on a face", () => {
  function slide(wet, paper) {
    const ice = createIce();
    const surface = { ...desk, at: () => (wet ? 2 : 0), isPaper: () => paper };
    assert.ok(ice.release(cube));
    const p = ice.pieces[0];
    let rose = false,
      tipped = false;
    for (let i = 0; i < 240 && ice.moving; i++) {
      ice.step(1 / 120, surface, () => {});
      rose ||= p.vy > 0;
      tipped ||= Math.abs(p.rz) > 0.15;
      assert.ok(p.y >= p.size / 2 - 1e-7);
    }
    assert.ok(rose && tipped && p.settled && !ice.moving && ice.remaining);
    near(p.y, p.size / 2);
    near(p.rx, 0);
    near(p.rz, 0);
    return p.x;
  }
  const dry = slide(false, false);
  assert.ok(slide(true, false) > dry + 8);
  assert.ok(slide(false, true) < dry - 4);
});

test("a fast toss hits the sleeve, clears the plinth and stays above the desk lip", () => {
  const ice = createIce();
  const surface = {
    ...desk,
    walls: [
      { left: 36, right: 42, back: -100, front: 102 },
      { left: -80, right: 10, front: -44 },
    ],
  };
  ice.release({ ...cube, vx: 1700, vy: 35, vz: 775 });
  for (let i = 0; i < 50; i++) {
    ice.step(0.05, surface, () => {});
    const p = ice.pieces[0],
      r = p.size * Math.SQRT1_2;
    assert.ok(p.x <= 36 - r + 1e-6);
    assert.ok(p.z <= desk.bounds.front - r + 1e-6);
    assert.ok(p.x >= desk.bounds.left + r - 1e-6);
  }
  assert.equal(ice.moving, false);
  // Remeasuring the player can put its new footprint over resting ice.
  const p = ice.pieces[0];
  surface.walls = [{ left: -200, right: 200, front: p.z - 1 }];
  ice.step(0.5, surface, () => {});
  assert.ok(p.z >= surface.walls[0].front + p.size * Math.SQRT1_2 - 1e-6);
});

test("three cubes leaving the same lip separate without stacking or interpenetrating", () => {
  const ice = createIce();
  for (const size of [10, 12, 14]) ice.release({ ...cube, size });
  ice.step(2, desk, () => {});
  assert.ok(!ice.moving);
  for (const a of ice.pieces)
    for (const b of ice.pieces)
      if (a !== b) {
        near(a.y, a.size / 2);
        const x = b.x - a.x,
          z = b.z - a.z;
        const angle = a.ry - b.ry;
        const sum = Math.abs(Math.cos(angle)) + Math.abs(Math.sin(angle));
        assert.ok(
          [a, b].some((base) => {
            const r = (base.size + (base === a ? b : a).size * sum) / 2;
            const cos = Math.cos(base.ry),
              sin = Math.sin(base.ry);
            return Math.max(Math.abs(x * cos - z * sin), Math.abs(x * sin + z * cos)) > r - 1e-5;
          })
        );
      }
});

test("meltwater matches lost ice mass at every tick, even with long drying steps", () => {
  const ice = createIce(),
    spill = createSpill({ edges: {} });
  const sizes = [8, 12, 18];
  const mass = sizes.reduce((sum, d) => sum + 0.917 * d ** 3, 0);
  for (const [i, size] of sizes.entries()) ice.release({ ...cube, x: -100 + i * 65, size });
  let calls = 0;
  function deposit(x, z, volume) {
    calls++;
    assert.ok(volume > 0);
    assert.ok(spill.land(x, z, volume));
  }
  ice.step(0.1, spill, deposit);
  assert.equal(calls, 0);
  for (const dt of [2, 0.5, 30, 60, 40, 60, 100000]) {
    const n = ice.pieces.length,
      before = calls;
    ice.step(dt, spill, deposit);
    assert.ok(calls - before <= n);
    const { released, melted, remaining } = ice.measure();
    near(released, mass);
    near(melted, spill.measure().poured);
    near(
      remaining,
      ice.pieces.reduce((sum, p) => sum + 0.917 * p.size ** 3, 0)
    );
    near(remaining + melted, mass);
    if (dt === 60 && n === 3) assert.equal(ice.pieces.length, 3);
    if (dt === 40) assert.equal(ice.pieces.length, 2);
    if (dt === 60 && n === 2) assert.equal(ice.pieces.length, 1);
  }
  assert.ok(!ice.remaining && !ice.moving);
  near(ice.measure().melted, mass);
});

test("a refused deposit is held for retry, and reset forgets the previous drink", () => {
  const ice = createIce(),
    pieces = ice.pieces;
  assert.equal(ice.release({ ...cube, size: 0 }), false);
  assert.equal(ice.release({ ...cube, x: NaN }), false);
  ice.release(cube);
  ice.step(250, desk, () => false);
  near(ice.measure().melted, 0);
  let water = 0;
  ice.step(0, desk, () => assert.fail("a paused desk cannot deposit"));
  ice.step(0.5, desk, (x, z, amount) => {
    water += amount;
  });
  near(water, 0.917 * cube.size ** 3);
  ice.release(cube);
  ice.reset();
  assert.equal(pieces.length, 0);
  assert.ok(!ice.remaining && !ice.moving);
  near(ice.measure().released, 0);
  near(ice.measure().melted, 0);
});

test("overlapping sleeve and turntable clearances cannot push a resting cube into each other", () => {
  const ice = createIce();
  ice.release({ ...cube, x: 0, z: 0, vx: 0 });
  ice.step(2, desk, () => {});
  const surface = {
    ...desk,
    walls: [
      { left: -60, right: 60, front: 4 },
      { left: -70, right: 70, back: 6, front: 22 },
    ],
  };
  ice.step(0.5, surface, () => {});
  const p = ice.pieces[0];
  near(p.x, 0);
  assert.ok(p.z >= 22 + p.size * Math.SQRT1_2);
});

test("the same flight and 45 seconds of melting agree at 30, 60 and 120 Hz", () => {
  const sample = (rate) => {
    const ice = createIce();
    ice.release(cube);
    for (let i = 0; i < rate * 2; i++) ice.step(1 / rate, desk, () => {});
    ice.step(45, desk, () => {});
    return ice.pieces[0];
  };
  const ref = sample(120);
  for (const rate of [30, 60]) {
    const piece = sample(rate);
    near(piece.x, ref.x);
    near(piece.ry, ref.ry);
    near(piece.size, ref.size);
    near(piece.water, ref.water);
  }
});

test("a passing paw can send a grounded cube sliding again without changing its water budget", () => {
  const ice = createIce();
  const surface = { at: () => 1, isPaper: () => false };
  ice.release({ x: 0, y: 120, z: 0, size: 15 });
  assert.equal(ice.nudge(0, 0), false);
  ice.step(1.6, surface, () => true);
  assert.equal(ice.moving, false);
  assert.equal(ice.nudge(-18, 0), false);
  assert.equal(ice.nudge(-4, 0), true);
  const before = ice.measure();
  ice.step(2, surface, () => true);
  assert.ok(ice.pieces[0].x > 5);
  assert.equal(ice.moving, false);
  const after = ice.measure();
  assert.ok(after.melted > before.melted);
  assert.ok(Math.abs(after.remaining + after.melted - before.released) < 1e-7);
});
