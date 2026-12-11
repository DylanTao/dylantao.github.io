// The text font is served in two files for each style (bin/subset_inter.py): a small one with the characters
// these pages use, and the whole one for the rest. These tests keep the three records of that split in step:
// the files, assets/fonts/inter/provenance.json and the @font-face rules in _sass/_reading.scss. They need no
// font library. `python bin/subset_inter.py check` reads the fonts themselves, and
// `node bin/compare_font_drawing.cjs` compares their drawing.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url));
const sha256 = (file) => createHash("sha256").update(read(file)).digest("hex");
const provenance = JSON.parse(read("assets/fonts/inter/provenance.json").toString("utf8"));
const reading = read("_sass/_reading.scss").toString("utf8");
const faces = [...reading.matchAll(/@font-face\s*\{[^}]*\}/g)].map((match) => match[0]).filter((block) => block.includes("fonts/inter/"));
const faceOf = (file) => faces.filter((block) => block.includes(`fonts/inter/${file}"`));
const declared = (block, property) =>
  block
    .match(new RegExp(`${property}:\\s*([^;]+);`))?.[1]
    .replace(/\s+/g, " ")
    .trim();
const points = (list) => {
  const all = new Set();
  for (const part of list.split(",")) {
    const [first, last] = part.trim().replace(/^U\+/, "").split("-");
    for (let cp = parseInt(first, 16); cp <= parseInt(last ?? first, 16); cp += 1) all.add(cp);
  }
  return all;
};
const pairs = provenance.subsets?.assets ?? [];

test("Inter has a small file for the upright and the italic style", () => {
  assert.deepEqual(pairs.map((pair) => [pair.file, pair.from]).sort(), [
    ["Inter-Italic-Latin.woff2", "Inter-Italic.woff2"],
    ["Inter-Latin.woff2", "Inter.woff2"],
  ]);
});

for (const pair of pairs) {
  test(`${pair.file} is the file provenance.json records, cut from the present ${pair.from}`, () => {
    assert.equal(sha256(`assets/fonts/inter/${pair.file}`), pair.sha256);
    assert.equal(sha256(`assets/fonts/inter/${pair.from}`), pair.fromSha256, `${pair.from} changed: run python bin/subset_inter.py write`);
    const whole = provenance.assets.find((asset) => asset.file === pair.from);
    assert.equal(whole?.sha256, pair.fromSha256);
  });

  test(`${pair.file} is less than half of ${pair.from}`, () => {
    assert.ok(read(`assets/fonts/inter/${pair.file}`).length * 2 < read(`assets/fonts/inter/${pair.from}`).length);
  });

  test(`_reading.scss declares ${pair.file} and ${pair.from} once each, with the recorded ranges`, () => {
    const [small, ...moreSmall] = faceOf(pair.file);
    const [whole, ...moreWhole] = faceOf(pair.from);
    assert.ok(small && whole && !moreSmall.length && !moreWhole.length);
    assert.equal(declared(small, "unicode-range"), pair.unicodeRange);
    assert.equal(declared(whole, "unicode-range"), pair.restOfWholeFile);
    for (const property of ["font-family", "font-weight", "font-style", "font-display"]) {
      assert.equal(declared(small, property), declared(whole, property), `${property} differs between the two files of a pair`);
    }
    assert.equal(declared(small, "font-weight"), "400 600");
    assert.equal(declared(small, "font-display"), "swap");
  });

  test(`no character belongs to both ${pair.file} and ${pair.from}`, () => {
    const small = points(pair.unicodeRange);
    const shared = [...points(pair.restOfWholeFile)].filter((cp) => small.has(cp));
    assert.deepEqual(shared, []);
  });

  test(`${pair.file} covers Latin text, its punctuation and the arrows the pages use`, () => {
    const small = points(pair.unicodeRange);
    for (const character of "Aa Zz 09 .,;:!?'\"()-–—…‘’“”•×é ñ ü ø ł → ← ↗ ≈ −") {
      assert.ok(small.has(character.codePointAt(0)), `U+${character.codePointAt(0).toString(16).toUpperCase()} is not in the small file's range`);
    }
  });
}
