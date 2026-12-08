import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { LIMITS, assess, centreSquare, contrast, luminance, servedPath } = require("../bin/make_share_card.cjs");

const WHITE = [255, 255, 255];
const INK = "rgb(35, 40, 42)";
// One text 400 x 40 at (400, 100), as the page reports it.
const text = (extra = {}) => ({ kind: "line", text: "Making AI tools", box: [400, 100, 400, 40], fontSize: 32, capHeight: 23, color: INK, ...extra });
const judge = (texts, square = [], readPixel = () => WHITE) => assess({ texts, square }, readPixel);

test("contrast follows WCAG: black on white is 21:1, and #767676 is the lightest grey that passes 4.5:1", () => {
  assert.equal(Math.round(contrast(luminance([0, 0, 0]), luminance(WHITE)) * 100) / 100, 21);
  assert.ok(contrast(luminance([118, 118, 118]), luminance(WHITE)) >= LIMITS.contrast);
  assert.ok(contrast(luminance([119, 119, 119]), luminance(WHITE)) < LIMITS.contrast);
});

test("text needs 32 px, and the name a cap height of 64 px", () => {
  assert.equal(judge([text()]).ok, true);
  assert.equal(judge([text({ fontSize: 31 })]).ok, false);
  const name = { kind: "name", text: "Sirui Tao", box: [360, 26, 480, 104], fontSize: 104, color: INK };
  assert.equal(judge([{ ...name, capHeight: 64 }]).ok, true);
  const short = judge([{ ...name, capHeight: 63 }]);
  assert.equal(short.ok, false);
  assert.equal(short.texts[0].sizeMin, 64);
});

test("contrast is read at the 1st percentile of what lies behind the text", () => {
  // Pale grey ink on white fails everywhere.
  assert.equal(judge([text({ color: "rgb(170, 170, 170)" })]).ok, false);
  // One stray pixel of ink colour behind the text is ignored...
  const stray = judge([text()], [], (x, y) => (x === 400 && y === 100 ? [35, 40, 42] : WHITE));
  assert.equal(stray.ok, true);
  // ...but a band of it across 3% of the box is not.
  const band = judge([text()], [], (x) => (x < 412 ? [35, 40, 42] : WHITE));
  assert.equal(band.ok, false);
  assert.equal(band.texts[0].contrast, 1);
});

test("what a square preview must keep sits inside the centre 630 x 630", () => {
  assert.deepEqual(centreSquare(1200, 630), [285, 0, 915, 630]);
  assert.equal(judge([], [{ what: "name", box: [361, 26, 839, 130] }]).ok, true);
  const out = judge([], [{ what: "house", box: [280, 236, 597, 606] }]);
  assert.equal(out.ok, false);
  assert.equal(out.square[0].inside, false);
});

test("pictures are served from this machine, one by one in a | list, and a missing one is an error", () => {
  const here = fileURLToPath(new URL(".", import.meta.url));
  assert.equal(servedPath("One home, six ways", here), "One home, six ways", "words pass through");
  const picture = "../assets/img/publication_preview/designweaver.png";
  assert.match(servedPath(picture, here), /^\/file\/.*designweaver\.png$/);
  const two = servedPath(`${picture}|${picture}`, here).split("|");
  assert.equal(two.length, 2);
  assert.throws(() => servedPath("no-such-picture.png", here), /picture not found/);
  assert.equal(servedPath("https://example.org/a.png", here), "https://example.org/a.png");
});
