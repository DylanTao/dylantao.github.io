// What bin/count_one_off_values.cjs calls hand-written and what it calls named (docs/todo.md, step Y7).
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const count = require("../bin/count_one_off_values.cjs");

const kinds = (property, value) => count.classify({ property, value }).map((f) => f.kind);

test("declarations are read with their property and value, and comments are left out", () => {
  const found = count.declarations(`
    // color: #111;
    .card { color: #222; /* border-radius: 3px; */ margin: 0 auto }
    .card:hover { transition:
      opacity 200ms ease,
      transform 300ms ease; }
    $sass-variable: #333;
    .skip { width: #{$w}; }
  `);
  assert.deepEqual(
    found.map((d) => `${d.property}=${d.value}`),
    ["color=#222", "margin=0 auto", "transition=opacity 200ms ease, transform 300ms ease"]
  );
});

test("a colour is hand-written in a property, and a definition when it is given to a name", () => {
  assert.deepEqual(kinds("color", "#fff"), ["colour"]);
  assert.deepEqual(kinds("box-shadow", "0 1px 2px rgba(0, 0, 0, 0.2), inset 0 0 0 1px white"), ["colour", "colour"]);
  assert.deepEqual(kinds("--md-lite-surface", "#fbf8f2"), ["colourShared"]);
  assert.deepEqual(kinds("--card-edge", "hsl(30 20% 50%)"), ["colourLocal"]);
});

test("a fallback inside var(), a mixed colour of names and a picture's address are not hand-written colours", () => {
  assert.deepEqual(kinds("color", "var(--global-text-color, #222)"), []);
  assert.deepEqual(kinds("background", "color-mix(in srgb, var(--global-card-bg-color) 84%, transparent)"), []);
  assert.deepEqual(kinds("background-image", 'url("/assets/img/paper-white.png")'), []);
  assert.deepEqual(count.rawColours("var(--a, var(--b, #000)) #abc"), ["#abc"]);
});

test("corners: a step of the scale written out, an odd value, the scale itself, and a shape", () => {
  const step = count.classify({ property: "border-radius", value: "0.5rem" });
  assert.deepEqual(
    step.map((f) => [f.kind, f.onScale]),
    [["corner", true]]
  );
  const odd = count.classify({ property: "border-top-left-radius", value: "1.18rem" });
  assert.deepEqual(
    odd.map((f) => [f.kind, f.onScale]),
    [["corner", false]]
  );
  assert.deepEqual(kinds("border-radius", "var(--md-lite-shape-md)"), ["cornerNamed"]);
  assert.deepEqual(kinds("border-radius", "calc(var(--md-lite-shape-lg) - 0.5rem)"), ["cornerNamed"]);
  assert.deepEqual(kinds("border-radius", "50%"), []);
  assert.deepEqual(kinds("border-radius", "0 0 50% 50% / 0 0 78% 78%"), []);
});

test("type sizes: one of the named sizes, or a number", () => {
  assert.deepEqual(kinds("font-size", "var(--type-body)"), ["typeNamed"]);
  assert.deepEqual(kinds("font-size", "0.92rem"), ["type"]);
  assert.deepEqual(kinds("font-size", "clamp(3rem, 5.4vw, 5rem)"), ["type"]);
  assert.deepEqual(kinds("font-size", "inherit"), []);
});

test("timings: a number, a named duration, and the switch that turns motion off", () => {
  assert.deepEqual(kinds("transition", "opacity 160ms ease, transform var(--spring-confident-duration) var(--spring-confident)"), ["timing"]);
  assert.deepEqual(kinds("transition", "color var(--motion-standard)"), ["timingNamed"]);
  assert.deepEqual(kinds("transition-duration", "0.001ms !important"), []);
  assert.deepEqual(kinds("animation", "spin 1.2s linear infinite"), ["timing"]);
});

test("a file's counts add up, and its different values are listed once each", () => {
  const { counts, values } = count.countFile(`
    .a { color: #fff; border-radius: 8px; font-size: 0.9rem; padding: 0.5rem 1rem; }
    .b { color: #fff; border-radius: var(--md-lite-shape-sm); font-size: var(--type-meta); transition: opacity 200ms; }
  `);
  assert.equal(counts.colour, 2);
  assert.equal(values.colour.get("#fff"), 2);
  assert.equal(counts.corner, 1);
  assert.equal(counts.cornerOnScale, 1);
  assert.equal(counts.cornerNamed, 1);
  assert.equal(counts.type, 1);
  assert.equal(counts.typeNamed, 1);
  assert.equal(counts.timing, 1);
  assert.equal(counts.space, 2);
});
