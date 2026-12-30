import { strict as assert } from "node:assert";
import { createSpill as baseline } from "./baseline.mjs";
const { createSpill: candidate } = await import("../../../../assets/js/home-desk/spill.mjs");
const fields = ["h", "paper", "stain", "ring", "damp", "water"];
let steps = 0,
  cells = 0,
  flowing = 0,
  drying = 0,
  asleep = 0,
  dripped = 0;
for (const seed of [0, 1, 460, 2775786011, 0xffffffff])
  for (const cell of [2.6, 3.25, 5])
    for (const n of [0, 3, 7, 12]) {
      const desk = {
        left: -101,
        right: 127,
        back: -64,
        front: 137,
        seed,
        cell,
        viscosity: seed % 2 ? 0.84 : 1.4,
        expectMelt: seed % 2 === 0,
        edges: { front: n !== 3 },
        walls: [{ left: 5, right: 48, front: 42 }],
        slips: [{ x: -68, z: 72, w: 160, d: 37, angle: -0.07 }],
      };
      const a = baseline(desk),
        b = candidate(desk);
      const both = (fn) => {
        const p = fn(a),
          q = fn(b);
        assert.deepEqual(p, q);
        return p;
      };
      for (let j = 0; j < n; j++) both((f) => f.prepare({ x: n === 7 ? 1200 : 46, y: 94, z: 20, vx: 16, vy: 0, vz: 159 }, 4300));
      const detail = (k) => "seed " + seed + " cell " + cell + " n " + n + " field " + k;
      for (let i = 0; i < (seed === 460 ? 470 : 134); i++) {
        if (i === 28 || (i === 0 && n === 3))
          both((f) => f.setDesk({ walls: [{ left: -51, right: 11, front: 52 }], slips: [{ x: -28, z: 75, w: 133, d: 43, angle: 0.12 }] }));
        if (i < 26) both((f) => f.land(3 + i, 24 + i * 3.5, 804, 38, 248, n === 7 ? 0 : i % 3 === 0 ? 0.22 : 0));
        if (i === 50) both((f) => f.disturb(17, 91, 32, 134, -181, 1.4));
        if (i === 57) both((f) => f.stamp(23, 65, 25));
        if (i === 73) both((f) => f.liftFilm(17, 91, 18));
        if (i === 93) both((f) => f.land(-90, 11, 22, 0, 0, 1));
        if (i === 115) both((f) => f.land(118, 113, 165, 61, -23, 0.7));
        if (i === 98) both((f) => f.setDesk({}));
        if (i === 110) both((f) => f.setDesk({ walls: [{ left: -101, right: 122, back: 116, front: 138 }] }));
        if (i === 370) both((f) => f.land(40, 41, 50, 80, -25));
        const dt = i > 130 ? 0.5 : 1 / [30, 60, 120, 54, 16, 25, 90][i % 7];
        dripped += both((f) => f.step(dt)).length;
        for (const k of fields) {
          if (a[k] == null) assert.equal(b[k], a[k]);
          else assert.ok(Buffer.from(a[k].buffer).equals(Buffer.from(b[k].buffer)), detail(k) + " at " + i);
        }
        assert.deepEqual(a.box, b.box);
        assert.deepEqual(a.beads, b.beads);
        assert.equal(a.mode, b.mode);
        assert.equal(a.dripping, b.dripping);
        assert.equal(a.deskFade, b.deskFade);
        steps++;
        cells += a.nx * a.nz;
        if (a.mode === "flowing") flowing++;
        else if (a.mode === "drying") drying++;
        else asleep++;
      }
      assert.deepEqual(a.measure(), b.measure());
    }
console.log({ steps, cells, flowing, drying, asleep, dripped });
