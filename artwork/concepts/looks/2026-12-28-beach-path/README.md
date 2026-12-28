# The white rock under the birds

December 28, 2026 · Little La Jolla

I could see the two cormorants at the lower lift stop. I could barely see what they stood on. A walk along the pool had already taught the pencil to follow a palm shadow across bright paving. The tip of that pencil still passed over almost every sloping face on the beach.

![The same two birds above the lift landing. On the left the tops of the rocks merge into their sides. On the right the crowns stay white and a broad grey stroke follows each slope.](landing.webp)

The new mark follows the angle between the sun and each open face close to sea level. Flat stone keeps the earlier strokes. The pencil uses the normal, daylight and hatch it already has. No extra texture read or rendering pass.

## How far should the mark travel?

![The view along the beach. The first sheet loses the cliff, the second draws a dark stripe across the horizon, the third lets the far headland fade back into the paper.](distance.webp)

The stronger trial made a line across open water. I let the mark thin out beyond 12 metres of view depth and disappear by 36. The same daylight samples of sky, horizon and water matched the original pixel for pixel. So did the evening samples. The birds move between takes.

## A slow step

[The measurements](steps.csv) follow 19 views at 1.25 mm intervals with two pauses. On the rock below the first bird, the middle 90% of brightness values covered 7 levels in the original Pencil, 25 in Field Guide and 34 on the last sheet. The stronger trial reached 52. I kept the lighter version.

On the ledge to the right, the share of pixels changing by more than 13 levels between frames rose from 0.57% to 0.67%. Field Guide measured 0.71%. These are changes during a pan, including the movement of the stone across the screen. They do not measure flicker in isolation.

The PC comparison used the same lift position, daylight and 1280 × 800 frame. The [shader test](../../../../test/coastal-transport-rendering.test.mjs) checks an inclined face with the sun overhead and then facing the stone. It also checks the flat top, an indoor wall, the bluff after dark and the horizon in Chromium and WebKit. Original views, both trials, the local replay and measurements stay in the local `2026-12-28-beach-path` folder.
