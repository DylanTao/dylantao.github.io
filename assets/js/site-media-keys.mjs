// Pure rules for the panel's Style chooser and Volume meter (assets/js/site-media.mjs), kept apart
// so they can be tested without a page (test/site-media-keys.test.mjs).

// Volume, in whole percent. Left/Right (and Down/Up) move by 5, Page Down/Page Up by 20, Home and
// End go to 0 and 100. Any other key returns null and is left to the browser.
const volumeKeys = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, PageDown: -20, PageUp: 20 };
export function volumeAfterKey(level, key) {
  if (key === "Home") return 0;
  if (key === "End") return 100;
  if (!(key in volumeKeys)) return null;
  const step = volumeKeys[key];
  // From an in-between level the first press lands on the grid (37 → 40 or 35), then steps.
  const snapped = step > 0 ? Math.floor(level / 5) * 5 : Math.ceil(level / 5) * 5;
  return Math.min(100, Math.max(0, snapped + step));
}

// The shared level is 0 to 1; the control shows whole percent and says "Off" at zero.
export function volumePercent(volume) {
  const value = Number(volume);
  return Number.isFinite(value) ? Math.round(Math.min(1, Math.max(0, value)) * 100) : 100;
}
export function volumeText(percent) {
  return percent <= 0 ? "Off" : percent + "%";
}

// The Style slider: Left/Down and Right/Up move one look, and so do Page Down and Page Up; Home and
// End go to the first and last. It stops at the ends rather than wrapping, as a slider does. Any
// other key returns null and is left to the browser.
const stopKeys = { ArrowLeft: -1, ArrowDown: -1, PageDown: -1, ArrowRight: 1, ArrowUp: 1, PageUp: 1 };
export function stopAfterKey(index, key, count) {
  if (count < 1) return null;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  if (!(key in stopKeys)) return null;
  return Math.min(count - 1, Math.max(0, index + stopKeys[key]));
}

// Where a pointer `x` px along the track falls, in stops (fractional between two). `first` and
// `last` are the x of the first and last detent; outside them it holds at the ends.
export function trackPosition(x, first, last, count) {
  if (count < 2 || last <= first) return 0;
  return Math.min(1, Math.max(0, (x - first) / (last - first))) * (count - 1);
}

// The stop a position settles on.
export function nearestStop(position, count) {
  return Math.min(count - 1, Math.max(0, Math.round(position)));
}

// The volume pulses with the music while it plays. `pulseDepth` is how far the filled bars swell on a
// beat: a breath at 10% (under 2%), a clear beat at 100% (16%). Louder also follows the music more
// tightly: `pulseTimes` gives the envelope's rise and fall in seconds.
export function pulseDepth(percent) {
  const level = Math.min(1, Math.max(0, percent / 100));
  return level <= 0 ? 0 : 0.012 + 0.148 * level ** 1.5;
}
export function pulseTimes(percent) {
  const level = Math.min(1, Math.max(0, percent / 100));
  return { rise: 0.14 - 0.08 * level, fall: 0.5 - 0.22 * level };
}
// One step of an envelope that rises in `rise` seconds and falls in `fall`: it never jumps.
export function follow(previous, target, seconds, rise, fall) {
  const time = target > previous ? rise : fall;
  return previous + (target - previous) * (1 - Math.exp(-seconds / Math.max(1e-3, time)));
}
// How loud the music is now against its recent loudest, from 0 to 1, with the quiet floor taken away
// so the swell comes on the notes.
export function pulseTarget(level, peak) {
  if (!(peak > 1e-4) || !(level > 0)) return 0;
  return Math.min(1, Math.max(0, (level / peak - 0.3) / 0.7));
}
// Without a level to read (no Web Audio), a soft beat at the house pieces' tempo.
export function tempoPulse(seconds, bpm = 96) {
  const phase = (seconds * bpm) / 60;
  return (0.5 + 0.5 * Math.cos(2 * Math.PI * (phase - Math.floor(phase)))) ** 3;
}
