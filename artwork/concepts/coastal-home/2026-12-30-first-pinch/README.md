# The first pinch

The first two views are the original portrait Walk at rest and after a pinch. The next pair repeats the same gesture with the change. Look at the gap between the uprights of the rack.

![The rack stays still in the first pair and grows in the second](pinch.jpg)

At 390 × 844 the camera used to spend a 100 to 120 pixel pinch within the lens range hidden by the 90° portrait cap. Start the gesture at the visible limit. The displayed angle now changes from 90° to 78.45° without moving the walker. Home resets it. The first plus key and the wheel also have an immediate effect.

[Lens readings](lens.csv) give the mean absolute RGB difference in a 366 × 390 crop below the top controls, relative to the start or Home view. Use `node --test test/walk-lens.test.mjs` for the turn and interruption cases. With the site on port 8080, run `node artwork/concepts/coastal-home/2026-12-30-first-pinch/zoom.cjs <new-output-directory>` from the repository root. The probe uses Chromium touch emulation on Windows. A physical phone still needs the full walk, dive and return trip.
