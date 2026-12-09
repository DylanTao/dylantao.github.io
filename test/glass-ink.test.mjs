// The words on the glass panel follow what is behind it (assets/js/glass-ink.mjs): light over dark,
// dark over light, held steady in between and for a moment after a change, so they never flicker.
import { test } from "node:test";
import assert from "node:assert/strict";
import { composite, HOLD_MS, INK_DARK_ABOVE, INK_LIGHT_BELOW, inkFor, luminance, overFor, settle, summarise } from "../assets/js/glass-ink.mjs";

test("luminance is the WCAG relative luminance", () => {
  assert.equal(luminance([0, 0, 0]), 0);
  assert.ok(Math.abs(luminance([255, 255, 255]) - 1) < 1e-9);
  assert.ok(Math.abs(luminance([128, 128, 128]) - 0.2158) < 1e-3);
});

test("dark backdrops get light words and light backdrops dark words", () => {
  assert.equal(inkFor(0.01, "dark"), "light");
  assert.equal(inkFor(0.9, "light"), "dark");
});

test("between the two thresholds the words keep their ink (hysteresis)", () => {
  assert.ok(INK_LIGHT_BELOW < 0.18 && INK_DARK_ABOVE > 0.18, "the band holds the point where black and white words tie");
  const middle = (INK_LIGHT_BELOW + INK_DARK_ABOVE) / 2;
  assert.equal(inkFor(middle, "light"), "light");
  assert.equal(inkFor(middle, "dark"), "dark");
  // Scrolling back and forth across the middle does not flip the words.
  let ink = "dark";
  for (const l of [0.2, 0.16, 0.22, 0.15, 0.25, 0.2]) ink = inkFor(l, ink);
  assert.equal(ink, "dark");
});

test("an unknown backdrop keeps the words as they are", () => {
  assert.equal(inkFor(null, "light"), "light");
  assert.equal(inkFor(Number.NaN, "dark"), "dark");
});

test("layers composite top first over an opaque base", () => {
  assert.deepEqual(composite([], [10, 20, 30, 1]), [10, 20, 30]);
  assert.deepEqual(composite([[255, 255, 255, 1]], [0, 0, 0, 1]), [255, 255, 255]);
  const half = composite([[255, 255, 255, 0.5]], [0, 0, 0, 1]);
  assert.deepEqual(half, [127.5, 127.5, 127.5]);
  // Two layers: the top one is laid last.
  const two = composite(
    [
      [0, 0, 0, 0.5],
      [255, 255, 255, 1],
    ],
    [0, 0, 0, 1]
  );
  assert.deepEqual(two, [127.5, 127.5, 127.5]);
});

test("a sheet mostly over a picture that cannot be read does not decide from the few points left", () => {
  const points = [{ l: 0.01 }, { l: 0.01 }, { l: 0.01 }, ...Array.from({ length: 12 }, () => ({ picture: true, l: null }))];
  const found = summarise(points);
  assert.equal(found.mean, null);
  assert.equal(found.picture, true);
  assert.equal(overFor(found), "veil", "the scrim must carry the contrast alone");
  assert.equal(overFor(summarise([{ l: 0.9 }, { l: 0.8 }])), "paper");
  assert.equal(overFor(summarise([{ l: 0.9 }, { picture: true, l: 0.8 }])), "picture");
  // A dark band under part of the sheet: the scrim is as strong as over a picture.
  assert.equal(overFor(summarise([{ l: 0.9 }, { l: 0.85 }, { l: 0.01 }])), "mixed");
  const readable = summarise([{ l: 0.1 }, { l: 0.3 }, { picture: true, l: 0.5 }]);
  assert.ok(Math.abs(readable.mean - 0.3) < 1e-9);
  assert.equal(readable.picture, true);
});

test("a change of words is held for HOLD_MS before it shows", () => {
  let s = settle("dark", "light", null, 0);
  assert.equal(s.shown, "dark");
  assert.deepEqual(s.pending, { value: "light", since: 0 });
  s = settle("dark", "light", s.pending, HOLD_MS - 1);
  assert.equal(s.shown, "dark");
  s = settle("dark", "light", s.pending, HOLD_MS);
  assert.equal(s.shown, "light");
  assert.equal(s.pending, null);
  // A band thinner than the hold never shows: the wanted ink returns before the hold is over.
  let t = settle("dark", "light", null, 0);
  t = settle("dark", "dark", t.pending, 60);
  assert.equal(t.shown, "dark");
  assert.equal(t.pending, null);
});
