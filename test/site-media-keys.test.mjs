import test from "node:test";
import assert from "node:assert/strict";
import {
  follow,
  nearestStop,
  pulseDepth,
  pulseTarget,
  pulseTimes,
  stopAfterKey,
  tempoPulse,
  trackPosition,
  volumeAfterKey,
  volumePercent,
  volumeText,
} from "../assets/js/site-media-keys.mjs";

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

test("style slider keys: one look per arrow or page key, Home and End to the ends, no wrapping", () => {
  assert.equal(stopAfterKey(0, "ArrowRight", 6), 1);
  assert.equal(stopAfterKey(0, "ArrowUp", 6), 1);
  assert.equal(stopAfterKey(0, "PageUp", 6), 1);
  assert.equal(stopAfterKey(3, "ArrowLeft", 6), 2);
  assert.equal(stopAfterKey(3, "ArrowDown", 6), 2);
  assert.equal(stopAfterKey(3, "PageDown", 6), 2);
  assert.equal(stopAfterKey(5, "ArrowRight", 6), 5);
  assert.equal(stopAfterKey(0, "ArrowLeft", 6), 0);
  assert.equal(stopAfterKey(3, "Home", 6), 0);
  assert.equal(stopAfterKey(1, "End", 6), 5);
  assert.equal(stopAfterKey(1, "End", 7), 6);
  assert.equal(stopAfterKey(2, "Enter", 6), null);
  assert.equal(stopAfterKey(2, " ", 6), null);
  assert.equal(stopAfterKey(2, "Tab", 6), null);
  assert.equal(stopAfterKey(0, "ArrowRight", 0), null);
});

test("style slider track: a pointer maps to a position between the end detents and snaps to the nearest", () => {
  // Detents at 100, 160, 220, 280, 340, 400 (six looks, 60 px apart).
  assert.equal(trackPosition(100, 100, 400, 6), 0);
  assert.equal(trackPosition(400, 100, 400, 6), 5);
  assert.equal(trackPosition(250, 100, 400, 6), 2.5);
  assert.equal(trackPosition(40, 100, 400, 6), 0);
  assert.equal(trackPosition(480, 100, 400, 6), 5);
  assert.equal(trackPosition(250, 100, 100, 6), 0);
  assert.equal(trackPosition(250, 100, 400, 1), 0);
  assert.equal(nearestStop(0, 6), 0);
  assert.equal(nearestStop(2.49, 6), 2);
  assert.equal(nearestStop(2.5, 6), 3);
  assert.equal(nearestStop(-1, 6), 0);
  assert.equal(nearestStop(9, 6), 5);
  // Seven looks: the same track, detents 50 px apart; a tap 24 px from a detent still lands on it.
  assert.equal(nearestStop(trackPosition(174, 100, 400, 7), 7), 1);
  assert.equal(nearestStop(trackPosition(176, 100, 400, 7), 7), 2);
});

test("volume pulse: barely there at 10%, a clear beat at 100%, never deeper than the bars allow", () => {
  assert.equal(pulseDepth(0), 0);
  assert.ok(pulseDepth(10) > 0 && pulseDepth(10) < 0.02, String(pulseDepth(10)));
  assert.ok(pulseDepth(50) > 0.05 && pulseDepth(50) < 0.08, String(pulseDepth(50)));
  assert.ok(Math.abs(pulseDepth(100) - 0.16) < 1e-9);
  assert.equal(pulseDepth(150), pulseDepth(100));
  for (let level = 10; level <= 100; level += 10) assert.ok(pulseDepth(level) > pulseDepth(level - 10));
  // Louder is tighter: a quicker rise and fall, but never quicker than 60 ms up and 280 ms down.
  const quiet = pulseTimes(10),
    loud = pulseTimes(100);
  assert.ok(loud.rise < quiet.rise && loud.fall < quiet.fall);
  assert.ok(Math.abs(loud.rise - 0.06) < 1e-9 && Math.abs(loud.fall - 0.28) < 1e-9);
});

test("volume pulse: the envelope rises and falls smoothly toward the beat and ignores silence", () => {
  assert.equal(pulseTarget(0, 0.2), 0);
  assert.equal(pulseTarget(0.1, 0), 0);
  assert.equal(pulseTarget(0.2, 0.2), 1);
  assert.equal(pulseTarget(0.06, 0.2), 0);
  assert.ok(Math.abs(pulseTarget(0.13, 0.2) - 0.5) < 1e-9);
  // One 16 ms frame moves part of the way, never past the target, faster up than down.
  const up = follow(0, 1, 1 / 60, 0.06, 0.28),
    down = follow(1, 0, 1 / 60, 0.06, 0.28);
  assert.ok(up > 0 && up < 1);
  assert.ok(down < 1 && down > 0);
  assert.ok(up > 1 - down);
  assert.equal(follow(0.4, 0.4, 1 / 60, 0.06, 0.28), 0.4);
  // The tempo stand-in peaks on the beat and rests between beats.
  assert.ok(Math.abs(tempoPulse(0, 96) - 1) < 1e-9);
  assert.ok(tempoPulse(0.3125, 96) < 1e-6);
  assert.ok(Math.abs(tempoPulse(0.625, 96) - 1) < 1e-9);
});
