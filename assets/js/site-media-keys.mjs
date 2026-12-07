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

// A radio group: arrows move and select, wrapping at the ends; Home and End go to the first and last.
// Left and Right follow reading order; Up and Down move by a row of `columns` when the group is a grid.
export function radioAfterKey(index, key, count, columns = count) {
  const wrap = (i) => (i + count) % count;
  switch (key) {
    case "ArrowLeft":
      return wrap(index - 1);
    case "ArrowRight":
      return wrap(index + 1);
    case "ArrowUp":
      return columns < count ? wrap(index - columns) : wrap(index - 1);
    case "ArrowDown":
      return columns < count ? wrap(index + columns) : wrap(index + 1);
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}
