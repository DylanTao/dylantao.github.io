import assert from "node:assert/strict";
import test from "node:test";
import {
  MODE_MINUTE,
  formatMinute,
  isNight,
  litStop,
  minuteToPoint,
  modeForMinute,
  modeLabel,
  pointToMinute,
  skyColor,
  wrapMinute,
} from "../assets/js/sun-arc-math.mjs";

test("theme modes keep theme.js's boundaries (5, 11, 15, 20 o'clock)", () => {
  assert.equal(modeForMinute(299), "evening");
  assert.equal(modeForMinute(300), "morning");
  assert.equal(modeForMinute(659), "morning");
  assert.equal(modeForMinute(660), "noon");
  assert.equal(modeForMinute(899), "noon");
  assert.equal(modeForMinute(900), "afternoon");
  assert.equal(modeForMinute(1199), "afternoon");
  assert.equal(modeForMinute(1200), "evening");
  for (const [mode, minute] of Object.entries(MODE_MINUTE)) assert.equal(modeForMinute(minute), mode);
});

test("every minute maps to the arc and back", () => {
  for (let minute = 0; minute < 1440; minute += 7) {
    const { x, y } = minuteToPoint(minute);
    assert.equal(pointToMinute(x, y), minute, `minute ${minute}`);
    if (minute === 300 || minute === 1200) continue;
    assert.equal(y > 82, isNight(minute), `minute ${minute} sits on the ${isNight(minute) ? "night" : "day"} arc`);
  }
});

test("day rides above the horizon, night below, noon at the top", () => {
  assert.ok(minuteToPoint(750).y < minuteToPoint(480).y);
  assert.ok(minuteToPoint(720).y < 82 && minuteToPoint(60).y > 82);
  assert.ok(minuteToPoint(480).x < 120 && minuteToPoint(1020).x > 120);
});

test("labels, wrapping and sky colors stay in range", () => {
  assert.equal(formatMinute(0), "12:00 am");
  assert.equal(formatMinute(750), "12:30 pm");
  assert.equal(formatMinute(1439), "11:59 pm");
  assert.equal(wrapMinute(-15), 1425);
  assert.equal(wrapMinute(1445), 5);
  for (let minute = 0; minute < 1440; minute += 30) for (const channel of skyColor(minute)) assert.ok(channel >= 0 && channel <= 255);
  assert.notDeepEqual(skyColor(750), skyColor(1320));
});

test("the name of the part of the day agrees with the hour shown (F5)", () => {
  // The early morning is still the evening theme, but never called Evening.
  assert.equal(modeLabel("evening", 308), "Before dawn");
  assert.equal(modeLabel("evening", 30), "Night");
  assert.equal(modeLabel("evening", 1290), "Evening");
  assert.equal(modeLabel("evening", 1330), "Night");
  assert.equal(modeLabel("morning", 480), "Morning");
  assert.equal(modeLabel("evening"), "Evening");
  for (let minute = 0; minute < 1440; minute++) {
    const label = modeLabel(modeForMinute(minute), minute);
    if (minute < 720) assert.notEqual(label, "Evening", `minute ${minute}`);
    if (minute >= 720) assert.notEqual(label, "Morning", `minute ${minute}`);
  }
});

test("no stop is lit when the name shown is not a stop's: Night, Before dawn", () => {
  assert.equal(litStop("evening", 308), null);
  assert.equal(litStop("evening", 30), null);
  assert.equal(litStop("evening", 1330), null);
  assert.equal(litStop("evening", 1290), "evening");
  assert.equal(litStop("noon", 750), "noon");
  for (let minute = 0; minute < 1440; minute++) {
    const mode = modeForMinute(minute),
      lit = litStop(mode, minute);
    // A lit stop always names what the panel says; an unlit one leaves the name to the clock.
    if (lit) assert.equal(modeLabel(mode, minute), modeLabel(lit), `minute ${minute}`);
    else assert.ok(minute >= 1320 || minute < 300, `minute ${minute}`);
  }
});
