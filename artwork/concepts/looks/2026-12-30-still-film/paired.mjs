import { performance } from "node:perf_hooks";
const variants = ["base", "final"];
const mod = await Promise.all([import("./baseline.mjs"), import("../../../../assets/js/home-desk/spill.mjs")]);
const cases = ["wood", "paper", "melt", "drift", "phone", "quiet", "still"];
const stats = [];
const papers = [
  { x: -30, z: 70, w: 160, d: 37, angle: -0.07 },
  { x: -85, z: 117, w: 140, d: 27, angle: 0.105 },
];
const desk = {
  left: -280,
  right: 170,
  back: -200,
  front: 150,
  cell: 2.9,
  edges: { front: true },
  seed: 460,
  walls: [{ left: -244, right: -142, front: 54 }],
};
const seeds = [460, 27181, 48843, 319, 47332, 1, 2, 74, 87, 41];
const median = (a) => a.slice().sort((a, b) => a - b)[a.length >> 1];
function play(id, rep) {
  const melt = id === "melt" || id === "drift",
    drift = id === "drift",
    frames = id === "quiet" ? 630 : id === "still" ? 144 : 220;
  const state = mod.map((s, k) => {
    const f = s.createSpill({
      ...desk,
      seed: seeds[(rep + 10) % 10],
      cell: id === "phone" ? 4.7 : 2.9,
      slips: id === "wood" ? [] : papers,
      expectMelt: melt,
      viscosity: melt ? 1.05 : id === "wood" ? 1 : 1.14,
    });
    for (let n = 0; n < 12; n++) f.prepare({ x: 23, y: 91, z: 15, vx: 24, vy: 0, vz: 177 }, 4300);
    return { k, f, times: [], flowing: 0, drying: 0, n: 0, dryN: 0, late: 0, total: 0 };
  });
  for (let i = 0; i < frames; i++) {
    for (let j = 0; j < state.length; j++) {
      const q = state[(j + rep + i + 1000000 * state.length) % state.length],
        f = q.f;
      if (i < 49) for (let d = 0; d < 2; d++) f.land(23 + i * 0.1, 62 + i * 0.15, 474, 20, 91);
      if (melt && i >= 22) {
        f.land(drift ? -122 : 17, drift ? 12 : 67, 1, 0, 0, 1);
        f.land(drift ? 89 : 69, drift ? 129 : 78, 1, 0, 0, 1);
      }
      if (drift && i > 84 && i % 4 === 0) f.disturb(13 + i * 0.2, 78, 30, 72, 96, 0.4);
      const m = f.mode;
      const t = performance.now();
      f.step(1 / 60);
      const ms = performance.now() - t;
      q.times.push(ms);
      q.total += ms;
      if (m === "flowing") {
        q.flowing += ms;
        q.n++;
      } else {
        q.drying += ms;
        q.dryN++;
      }
      if (i >= 130) q.late += ms;
    }
  }
  for (const q of state) {
    const { times, k, f, ...s } = q;
    if (rep >= 0)
      console.log(
        JSON.stringify({
          ...s,
          id,
          rep,
          variant: variants[k],
          median: median(times),
          p90: times.slice().sort((a, b) => a - b)[Math.floor(0.9 * frames)],
          ratio: median(times.map((d, i) => d / Math.max(state[0].times[i], 0.000001))),
        })
      );
  }
}
const pairs = +(process.env.PAIRS || 8);
for (let rep = -1; rep < pairs; rep++)
  for (const id of cases.filter((v) => !process.env.CASES || process.env.CASES.split(",").includes(v))) play(id, rep);
