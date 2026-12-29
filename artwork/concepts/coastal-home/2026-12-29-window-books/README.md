# A seat past the turning bookcase

In the study I can push through the bookcase and walk straight out to supper. At night, the table was easy to see. The books at my elbow disappeared.

## In the house

![The dark shelves and the same view with a light tucked under the upper ledge, then daylight and the view back from the table](shelf.webp)

I tried leaving the light on while someone was in the library. That put a bright stripe on the wall even on a sunny afternoon. The new light follows the patio pendants instead. It fades in after dusk and goes out with them. The source runs 16 mm below the top ledge and 18 mm back from its front edge. The light falls off before the grill on the other side of the screen.

| Sample                      | Before | After |
| --------------------------- | -----: | ----: |
| Spines and plaster at 15:12 |   53.3 |  53.3 |
| Spines and plaster at 19:48 |   16.3 |  62.9 |
| Cushion at 19:48            |   25.9 |  44.7 |
| Supper table at 19:48       |   64.3 |  64.3 |

These are average pixel values on a 0–255 scale with RGB weights 0.2126, 0.7152 and 0.0722. I sampled the original PNGs at (170, 130) over 460 × 105 pixels, (415, 515) over 73 × 31 and (1080, 215) over 82 × 62. The eye was at (−10.12, 1.64, 0.52) looking at (−11.45, 0.46, −0.98), with a 72° vertical field of view. Chromium on the RTX 3080 Ti, 1440 × 900, DPR 1, Realistic, October 16. [The lighting check](../../../../test/light-installations.test.mjs) compares the library and exterior with and without this source. It also checks the room after midnight. The direct light uses an existing shader slot. The rebuilt diffuse field still contains 748,223 triangles.

## A fitting study

The following views are mockups. The side bench is in the house. The short return under the window is still a proposal.

![A loose seat, one facing the door, and one turned toward the water with the bookcase shut and open](fit.webp)

I tried a loose seat first. The gap behind it made the two pieces feel awkward together. Filling the corner gave me a place to rest a book. With the back against the low screen, though, I was looking straight at the swinging shelves. I turned the seat toward the pool. The short back now crosses the end of the original cushion.

![The dining table through the screen facing forward and the pool beyond the end of the screen with the seat turned](look.webp)

The [clearance check](clearance.mjs) reads the delivered shell, nearby coast, library and study. It tests the five volumes against static triangles and follows the nine moving parts through the full quarter turn. At each vertex the closest approach in z is at one end of the turn or where the radius points straight out. The seat ends at z = −0.730 m. No part of the bookcase gets past z = −0.4643 m, leaving at least 265 mm.

I reserved the space a reader would use to stand, all the way up to 1.79 m. Walking straight through the door at x = −10.60 m ran into that space. Veering 58 cm toward the pool after passing the hinge worked both ways. I moved a body of radius 240 mm in steps of at most 50 mm. The smallest horizontal gap to the reserved space at those samples was 132 mm.

These boxes cover one proposed movement. They cannot tell me how it feels to squeeze past, whether a bag would catch on the corner or if I would naturally take the bend. I kept the existing bench in the house.

Run `node artwork/concepts/coastal-home/2026-12-29-window-books/clearance.mjs` from the project root. The original captures, alternate seat positions and lighting trials are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-window-books/`.
