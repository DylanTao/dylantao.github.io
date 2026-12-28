# How close can Duh roll?

## The question · December 28

Sirui asked for better contact between Duh and the ice. After [the loose pieces](../2026-12-27-contact/README.md) started following the pottery, could the shell itself still slip inside?

## The same throw

At the fifth sixtieth of a second, look at the point between the white belly and Duh’s forehead.

| Before                                                                 | After                                | Beside the handle at 320 px                                                           |
| ---------------------------------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------- |
| ![The black shell cuts into the bottom of the white chin](before.webp) | ![The curves just touch](after.webp) | ![Duh deflects at the low return of the handle above the spilled pearls](handle.webp) |

![Iced coffee went from 4.39 pixels of overlap to zero, berry from 4.05 to zero](gap.webp)

## What changed

A fixed cylinder missed the curve of the belly. Follow each strip of the ceramic through the bounce. A side throw can catch the handle, so test the rings along its spine as well. The handle uses a conservative round envelope at its widest thickness. At phone widths, let the shell lean over the lip a little so it can still pass in front.

[Measured clearances](reach.csv) use a separate nearest-point check against the drawn profile and all 73 handle rings. The two old throws are the front view only. The new ones cover three directions, two drinks and 320, 390 and 1440 px. Across 324 visible samples no intersection exceeded a millionth of a desk pixel. The largest liquid balance residual was 0.00000094 mug volumes. The test covers a mug at rest. Touch feel and frame time on physical devices remain open.

## Reproduction

Local main, following `fa525251d`. Full frames and the Chromium replay, measurement and plotting scripts are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-28-ceramic-contact/`. The replay pins the drink, time and gesture for comparison. A separate browser check throws the actual page companion, verifies ice movement and return, and checks the reduced motion gesture.
