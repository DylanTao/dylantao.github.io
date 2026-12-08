import test from "node:test";
import assert from "node:assert/strict";
import { SILK_HOURS, SILK_PAPER, silkInksAt } from "../assets/js/home-scene/silkscreen-world.mjs";

// Silkscreen's law (docs/look-worlds.md): at most five inks and the paper on one screen.
test("silkscreen: every hour is the paper and five inks, and the paper never changes", () => {
  for (const hour of SILK_HOURS) assert.equal(hour.inks.length, 5, hour.name);
  for (let minute = 0; minute < 1440; minute += 15) {
    const { paper, inks } = silkInksAt(minute);
    assert.equal(inks.length, 5);
    assert.deepEqual(
      paper.map((v) => Math.round(v * 255)),
      [1, 3, 5].map((i) => parseInt(SILK_PAPER.slice(i, i + 2), 16))
    );
  }
});

test("silkscreen: the inks move continuously through the day and over midnight", () => {
  for (let minute = 0; minute < 1440; minute += 1) {
    const a = silkInksAt(minute),
      b = silkInksAt(minute + 1);
    a.inks.forEach((ink, i) => ink.forEach((value, c) => assert.ok(Math.abs(value - b.inks[i][c]) < 0.02, `${minute} ink ${i}`)));
  }
});

test("silkscreen: the dark ink is the darkest and the light ink the lightest, at every hour", () => {
  const luma = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  for (let minute = 0; minute < 1440; minute += 30) {
    const { inks, paper } = silkInksAt(minute);
    const [light, green, accent, cool, dark] = inks.map(luma);
    assert.ok(dark < Math.min(light, green, accent, cool), `${minute}: dark ink`);
    assert.ok(light > Math.max(green, accent, cool), `${minute}: light ink`);
    assert.ok(luma(paper) > light, `${minute}: paper`);
  }
});
