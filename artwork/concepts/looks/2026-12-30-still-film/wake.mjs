import { strict as assert } from "node:assert";
import { createSpill as before } from "./baseline.mjs";
import { createSpill as after } from "../../../../assets/js/home-desk/spill.mjs";
let steps = 0,
  wakes = 0,
  sleeps = 0,
  drying = 0,
  flowing = 0;
for (const seed of [21, 719, 0xffffffff])
  for (const cell of [2.6, 4.7]) {
    const desk = {
      left: -88,
      right: 88,
      back: -60,
      front: 60,
      cell,
      seed,
      expectMelt: true,
      edges: {},
      slips: [{ x: -7, z: -24, w: 58, d: 45, angle: 0.17 }],
    };
    const a = before(desk),
      b = after(desk);
    for (let n = 0; n < 3; n++) {
      for (const f of [a, b]) {
        f.land(-62, 15, 80, 0, 0, 0.6);
        f.land(35, 6, 127, 0, 0, 0.4);
        f.disturb(37, 6, 18, 35, 32);
      }
      wakes++;
      assert.equal(a.mode, "flowing");
      for (let frame = 0; frame < 980; frame++) {
        const dt = a.mode === "drying" ? 0.5 : 1 / 30;
        if (a.mode === "drying") drying++;
        else if (a.mode === "flowing") flowing++;
        assert.deepEqual(a.step(dt), b.step(dt));
        for (const key of ["h", "water", "stain", "ring", "paper", "damp"]) assert.deepEqual(a[key], b[key]);
        for (const key of ["mode", "dripping", "deskFade", "box", "beads"]) assert.deepEqual(a[key], b[key]);
        steps++;
        if (a.mode === "asleep") {
          sleeps++;
          break;
        }
      }
      assert.deepEqual(a.measure(), b.measure());
      assert.equal(a.mode, "asleep");
    }
  }
console.log({ steps, wakes, sleeps, drying, flowing });
