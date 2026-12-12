import assert from "node:assert/strict";
import { test } from "node:test";
import { readingURL, sample } from "../bin/measure_reading_frames.cjs";

test("the reading comparison stays on a local preview of the same article", () => {
  const url = readingURL("http://127.0.0.1:4187/");
  assert.equal(url.origin, "http://127.0.0.1:4187");
  assert.match(url.pathname, /^\/blog\//);
  assert.equal(readingURL("http://localhost:4000/").pathname, url.pathname);
  for (const host of ["https://dylantao.github.io/", "http://localhost.invalid/", "http://127.0.0.1/sub/", "http://user@localhost/"]) {
    assert.throws(() => readingURL(host), /local HTTP/);
  }
});

test("page totals become per-frame deltas with layout and style kept separate", () => {
  const a = { Timestamp: 6, ScriptDuration: 1, LayoutDuration: 1, RecalcStyleDuration: 2, LayoutCount: 22 };
  const b = { Timestamp: 11, ScriptDuration: 1.25, LayoutDuration: 1.125, RecalcStyleDuration: 2.5, LayoutCount: 25 };
  assert.deepEqual(sample(a, b, 125), { frames: 125, elapsed: 5, fps: 25, scriptMs: 2, layoutMs: 1, styleMs: 4, layouts: 3 });
  assert.throws(() => sample(a, b, 0), /Empty/);
  assert.throws(() => sample(a, a, 1), /Empty/);
  assert.throws(() => sample(a, { ...b, LayoutCount: 0 }, 125), /reset/);
  assert.throws(() => sample(a, { ...b, ScriptDuration: undefined }, 125), /Missing/);
});
