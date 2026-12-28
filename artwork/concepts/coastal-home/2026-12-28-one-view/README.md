# One arrow, one view

A visitor who prefers still pictures starts Film at dawn. Where does one press of the right arrow take them?

## The first press

![The previous control showed the same coast after one press](dawn.webp)

![The next view after one press now looks down the arrival stair](stair.webp)

The two old readings were 0 and 0.05 seconds, both on the same still. The arrival stair starts at 12 seconds. In Film, moving the slider with the keyboard would have taken 240 presses to reach that cut. The first boat cut lasts 17 seconds.

The slider now counts the available views when motion is reduced. Film has thirteen here and Boat has two. A rejected camera route drops out of the count. The player checks the destination again before a cut. If the path has become blocked, the control returns to the view still on screen. The slider reports the number, total and caption. Restoring motion brings the seconds back and leaves the player paused.

## At the last window

| Original portrait                                        | New portrait                                                           | Second boat view                             |
| -------------------------------------------------------- | ---------------------------------------------------------------------- | -------------------------------------------- |
| ![At night the window sits at the right edge](wide.webp) | ![The warm windows and the reflection above the controls](window.webp) | ![The second still from the boat](boat.webp) |

In the night view the bright rooms sat near the phone’s edge. I compared three lenses from the same position. At 18 degrees one end of the house fell out of the frame. At 30 the lights remained small. I kept 24 and aimed down enough to see the reflection. The moving film keeps its cut from the end of the dusk track. The landscape composition, camera path, lighting, geometry and score stay as before.

## Repeating the check

Run `node --test test/visitor-rails.test.mjs` and the desktop “house film” case in `test/visual/coastal-finish.spec.js`. It checks entry, cancellation, a key press, Home, End, the time scale after a change of motion preference, and the return to local weather. The player tests also cover a live obstacle, a rejected source shot and quiet previews.

The local study used a fixed November afternoon, Chromium with D3D11 at 1280 by 800 and an emulated touch screen at 390 by 900. In the phone capture I also tapped the end of each slider and the previous-view button. The software rendering attempt was stopped before a result. Physical devices and a spoken screen reader were not tested. The captures, `stills.cjs`, `pilot.cjs`, `tap.cjs` and logs are in `site-takeover-worktrees/tools/out/2026-12-28-one-view` on the PC.
