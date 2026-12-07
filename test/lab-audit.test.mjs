import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const L = require("../bin/lab_audit_lib.cjs");

test("contrast ratio matches WCAG reference values", () => {
  assert.equal(Math.round(L.contrastRatio([0, 0, 0], [255, 255, 255]) * 100) / 100, 21);
  assert.equal(L.contrastRatio([255, 255, 255], [255, 255, 255]), 1);
  // #767676 on white is the classic 4.54:1
  assert.equal(Math.round(L.contrastRatio([0x76, 0x76, 0x76], [255, 255, 255]) * 100) / 100, 4.54);
  // order does not matter
  assert.equal(L.contrastRatio([10, 20, 30], [200, 210, 220]), L.contrastRatio([200, 210, 220], [10, 20, 30]));
});

test("compositing text alpha over a background", () => {
  assert.deepEqual(L.composite([0, 0, 0], 1, [255, 255, 255]), [0, 0, 0]);
  assert.deepEqual(L.composite([0, 0, 0], 0, [255, 255, 255]), [255, 255, 255]);
  assert.deepEqual(L.composite([0, 0, 0], 0.5, [255, 255, 255]), [128, 128, 128]);
  assert.equal(L.effectiveAlpha(0.8, [0.5, 0.5]), 0.2);
  assert.equal(L.effectiveAlpha(1, []), 1);
});

test("large text follows WCAG sizes", () => {
  assert.equal(L.isLargeText(24, 400), true);
  assert.equal(L.isLargeText(23.9, 400), false);
  assert.equal(L.isLargeText(18.66, 700), true);
  assert.equal(L.isLargeText(18.66, 600), false);
});

test("brand orange test", () => {
  assert.equal(L.isBrandOrange(0xf0, 0x7a, 0x38), true);
  assert.equal(L.isBrandOrange(0xe8, 0x80, 0x40), true);
  assert.equal(L.isBrandOrange(0xf0, 0xc0, 0x38), false); // yellow: hue too far
  assert.equal(L.isBrandOrange(0xc0, 0x9a, 0x88), false); // dusty: saturation too low
  assert.equal(L.isBrandOrange(0xfc, 0xd8, 0xc4), false); // pastel: too light
  assert.equal(L.isBrandOrange(0x60, 0x2a, 0x0c), false); // brown: too dark
  assert.equal(L.isBrandOrange(0xf0, 0x38, 0x5a), false); // pink-red: across the hue wrap, still far
});

test("characters per line from line tops", () => {
  assert.equal(L.countLines([0, 1, 2, 20, 21, 40]), 3);
  assert.equal(L.countLines([]), 0);
  assert.equal(L.charsPerLine("a".repeat(120), [0, 20, 40]), 40);
  assert.equal(L.charsPerLine("one   two\nthree", [5]), "one two three".length);
  assert.equal(L.charsPerLine("text", []), 0);
});

test("quantile and median colour", () => {
  assert.equal(L.quantile([5, 1, 3], 0.5), 3);
  assert.deepEqual(
    L.medianColor([
      [0, 0, 0],
      [10, 20, 30],
      [255, 255, 255],
    ]),
    [10, 20, 30]
  );
  assert.equal(L.hex([240, 122, 56]), "#f07a38");
});
