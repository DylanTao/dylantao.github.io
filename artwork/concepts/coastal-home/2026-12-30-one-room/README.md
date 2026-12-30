# Opening the room once

On a slow connection I can change my mind twice before the house appears. The first switch to 3D starts one download. A return to 2D leaves that download in flight, and a second visit can use it. Previously, reaching the room triggered a resize and a restart of the daily routine for each pending visit.

[The opening replay](tap.cjs) holds the module, taps 3D, 2D, 3D, 3D, then holds the room index during one more trip to 2D. The 390 × 844 Chromium touch view requested one module and one shell in each run. The final resize and routine update ran four times before and once afterwards. The two full-screen room captures had identical RGB pixels. The count measures duplicate work. Startup time needs a separate test.

## A clear map underwater

![Rooms before and after. Surface overlaps the living room link on the left.](list.webp)

Floating touch controls used to cover the room list. [The swim](sea.cjs) uses the site's full-screen fallback, with a shortcut to stand at the same place on the beach. The swimmer heads out with the left thumb, taps Dive and rotates the viewport. Opening Rooms now puts the controls away. Closing it brings them back at the same depth. The swimmer reaches dry land again using the same stick.

![On the top row the map before and after the fix. Below, steering returns and the swimmer reaches the beach.](turn.webp)

## One Back gesture

A reload or Forward can restore the room's browser history entry with the room closed. Reopening now uses that entry. In [the browser replay](one-back.cjs), one Back closed the room in [all eight cases](one-back.csv) across Chromium and WebKit. Previously all eight stayed open. This isolates the two fallback displays in a small DOM with real browser history. It leaves native full screen to the browser.

## The record clock

Moving the playhead used to replace the two text nodes on every tick. Duh took that as a cue to scan the page again. The two clock columns have a fixed width and tabular digits. A time of the same length can change in place.

[Two replays](clock.cjs) ran 42 simulated seek events apiece with reduced motion, a fourfold CPU slowdown and WebGL disabled. Each used the local homepage with its own scripts removed, then loaded Duh and the timer code in isolation. In each run, 84 child list changes, 21 page scans and 18,396 layout reads fell to zero. The clock and its spoken value agreed. Adding a new button or switching to a longer time still caused a fresh scan. This measures seeking. Duh's first appearance needs a separate slow phone check.

## Replay

Run the four scripts from the repository root with the development server on port 8080. The rendered checks use reduced motion in desktop Chromium with emulated touch. They still need a physical phone.

```powershell
$proof = "artwork/concepts/coastal-home/2026-12-30-one-room"
node "$proof/one-back.cjs"
node "$proof/tap.cjs"
node "$proof/sea.cjs"
node "$proof/clock.cjs" reduced
```
