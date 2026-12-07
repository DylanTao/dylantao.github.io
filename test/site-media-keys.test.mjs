import test from "node:test";
import assert from "node:assert/strict";
import { radioAfterKey, volumeAfterKey, volumePercent, volumeText } from "../assets/js/site-media-keys.mjs";

test("volume keys: arrows move by 5, pages by 20, Home and End to the ends", () => {
  assert.equal(volumeAfterKey(50, "ArrowRight"), 55);
  assert.equal(volumeAfterKey(50, "ArrowUp"), 55);
  assert.equal(volumeAfterKey(50, "ArrowLeft"), 45);
  assert.equal(volumeAfterKey(50, "ArrowDown"), 45);
  assert.equal(volumeAfterKey(50, "PageUp"), 70);
  assert.equal(volumeAfterKey(50, "PageDown"), 30);
  assert.equal(volumeAfterKey(37, "Home"), 0);
  assert.equal(volumeAfterKey(37, "End"), 100);
  assert.equal(volumeAfterKey(50, "a"), null);
  assert.equal(volumeAfterKey(50, "Tab"), null);
});

test("volume keys: clamp at the ends and land on the five-step grid from a dragged level", () => {
  assert.equal(volumeAfterKey(98, "ArrowRight"), 100);
  assert.equal(volumeAfterKey(100, "PageUp"), 100);
  assert.equal(volumeAfterKey(3, "ArrowLeft"), 0);
  assert.equal(volumeAfterKey(0, "PageDown"), 0);
  assert.equal(volumeAfterKey(37, "ArrowRight"), 40);
  assert.equal(volumeAfterKey(37, "ArrowLeft"), 35);
  assert.equal(volumeAfterKey(37, "PageUp"), 55);
});

test("volume level: the shared 0 to 1 level shows as whole percent, Off at zero", () => {
  assert.equal(volumePercent(0), 0);
  assert.equal(volumePercent(0.1), 10);
  assert.equal(volumePercent(0.354), 35);
  assert.equal(volumePercent(1), 100);
  assert.equal(volumePercent("0.7"), 70);
  assert.equal(volumePercent(2), 100);
  assert.equal(volumePercent(-1), 0);
  assert.equal(volumePercent("nonsense"), 100);
  assert.equal(volumeText(0), "Off");
  assert.equal(volumeText(35), "35%");
  assert.equal(volumeText(100), "100%");
});

test("style radio group: arrows wrap, Home and End reach the ends", () => {
  assert.equal(radioAfterKey(0, "ArrowRight", 6), 1);
  assert.equal(radioAfterKey(5, "ArrowRight", 6), 0);
  assert.equal(radioAfterKey(0, "ArrowLeft", 6), 5);
  assert.equal(radioAfterKey(3, "Home", 6), 0);
  assert.equal(radioAfterKey(1, "End", 6), 5);
  assert.equal(radioAfterKey(2, "Enter", 6), null);
  assert.equal(radioAfterKey(2, " ", 6), null);
});

test("style radio group: in two rows of three, Up and Down move by a row", () => {
  assert.equal(radioAfterKey(1, "ArrowDown", 6, 3), 4);
  assert.equal(radioAfterKey(4, "ArrowUp", 6, 3), 1);
  assert.equal(radioAfterKey(4, "ArrowDown", 6, 3), 1);
  // In one row Up and Down act as Left and Right.
  assert.equal(radioAfterKey(1, "ArrowDown", 6), 2);
  assert.equal(radioAfterKey(1, "ArrowUp", 6), 0);
});
