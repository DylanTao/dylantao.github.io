// Compare simulation state and the CPU texture bytes from each version, including the first draw.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { coffeeLevel } from "../../../../assets/js/home-desk/mug-physics.mjs";

const source = (name, base) => {
  const path = "assets/js/home-desk/" + name + ".mjs";
  return (base ? execFileSync("git", ["show", "14c93de86:" + path], { encoding: "utf8" }) : readFileSync(path, "utf8")).replaceAll("\r", "");
};
function compileTexture(base) {
  // Execute the real blur and upload loops with a buffer in place of the WebGL texture.
  const mug = source("mug", base);
  const code = mug.slice(mug.indexOf("  function blurred("), mug.indexOf("  const shadow =", mug.indexOf("  function blurred(")));
  assert.ok(code.includes("function uploadSpill"));
  return new Function(
    "spill",
    "still",
    `
    let spillDirty, blurA, blurB, written;
    const spillData=new Uint8Array(spill.nx*spill.nz*4), spillTexture={}, coverFilm=()=>{};
    ${code}
    return () => {spillDirty=true;uploadSpill();return Buffer.from(spillData.buffer);};
  `
  );
}
async function make(base) {
  const mod = await import("data:text/javascript;base64," + Buffer.from(source("spill", base)).toString("base64"));
  const texture = compileTexture(base);
  return (options, desk, still) => {
    const s = mod.createSpill(base ? options : { ...options, ...desk });
    if (base) s.setDesk(desk);
    return { s, read: texture(s, still) };
  };
}
const before = await make(true),
  after = await make(false);
const slips = [
  { x: -160, z: 40, w: 240, d: 60, angle: 0.2 },
  { x: -55, z: -70, w: 85, d: 115, angle: -0.43 },
];
const walls = [
  { left: -170, right: -104, front: 54 },
  { left: 75, right: 150, back: -95, front: 48 },
];
const level = coffeeLevel(460),
  volume = level * 56000,
  duration = 0.25 + level * 0.8,
  push = 46 + 34 * Math.min(1, level / duration);
const cases = [
  { name: "morning", desk: {}, frames: 2041 },
  { name: "paper", desk: { slips, walls }, frames: 2041 },
  { name: "narrow", desk: { slips, walls }, cell: 4.6, frames: 300 },
  { name: "scattered", desk: { slips, walls }, frames: 360, closed: true },
  { name: "still", desk: { slips, walls }, frames: 1, still: true },
];
for (const { name, desk, frames, still = false, cell = 2.8, closed = false } of cases) {
  const options = { left: -280, right: 170, back: -200, front: 150, cell, edges: { front: !closed }, seed: 460 };
  const a = before(options, desk, still),
    b = after(options, desk, still);
  function step(s, n, t) {
    if (still) {
      s.land(38, 76, 3400);
      s.dryOut();
      return [];
    }
    if (closed) {
      if (!n) {
        s.land(-83, 61, 1900, 220, 25);
        s.land(68, -58, 2350, -230, 5);
        s.land(-9, -29, 3000, 10, 15);
      }
      if (n === 42) s.stamp(-9, -29, 14);
      if (n === 82) s.setDesk({ slips: [{ x: -45, z: -45, w: 115, d: 105, angle: 0.37 }] });
      if (n === 126) s.land(-5, 35, 1300, -45, -25);
      return s.step([1 / 120, 1 / 30, 1 / 60, 0.064][n % 4]);
    }
    if (t < duration)
      for (let d = 0; d < 2; d++) s.land(23 + (t / duration) * 4, 62 + (t / duration) * 6, volume / 60 / duration / 2, 0.27 * push, push);
    return s.step(1 / 60);
  }
  for (let i = 0, t = 0; i < frames; i++, t += 1 / 60) {
    assert.deepEqual(step(a.s, i, t), step(b.s, i, t));
    for (const key of ["h", "damp", "stain", "ring", "paper"])
      assert.ok(Buffer.from(a.s[key].buffer).equals(Buffer.from(b.s[key].buffer)), name + " " + key + " " + i);
    for (const key of ["box", "mode", "beads", "deskFade", "dripping"]) assert.deepEqual(a.s[key], b.s[key]);
    const oldBytes = a.read(),
      newBytes = b.read();
    assert.ok(oldBytes.equals(newBytes), name + " texture " + i);
  }
  assert.deepEqual(a.s.measure(), b.s.measure());
  console.log(name, frames, "matched", a.s.nx, a.s.nz, a.s.measure().drops, "drops", a.s.measure().stainedArea, "stained");
}

// Replay both octaves of all five seeded maps, including the same two successive
// periods of 16, so changes in random-number consumption also fail this comparison.
function fieldGenerator(base) {
  const s = source("spill", base);
  const code = s.slice(s.indexOf("function seeded"), s.indexOf("// Paper slips"));
  return new Function(
    code +
      `
    return function field(nx,nz) {
      const random=seeded(460);
      return [7,2.2,11,16,16].map(period=>valueNoise(nx,nz,period,random));
    };`
  )();
}
const oldFields = fieldGenerator(true),
  newFields = fieldGenerator(false);
function time(g) {
  const start = performance.now();
  const fields = g(161, 125);
  return { ms: +(performance.now() - start).toFixed(4), fields };
}
const times = { before: [], after: [] };
for (let i = 0; i < 25; i++) {
  const [a, b] = i % 2 ? [time(newFields), time(oldFields)].reverse() : [time(oldFields), time(newFields)];
  assert.deepEqual(a.fields, b.fields);
  times.before.push(a.ms);
  times.after.push(b.ms);
}
for (const [n, m] of [
  [8, 8],
  [91, 109],
  [38, 157],
  [326, 230],
  [192, 64],
])
  assert.deepEqual(oldFields(n, m), newFields(n, m));
console.log("Noise matched on six grids", JSON.stringify(times));
