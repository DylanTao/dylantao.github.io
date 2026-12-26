# Land behind the house

Pull back from the cove and look at the right edge of the cliff. With the distant terrain still on the wire, the foundations used to end in a straight cut. The land in the sky drawing sat behind the water. The sea still ran right up to the cut.

![Two views of the old cut, the temporary relief, and the finished landscape, read from left to right](coast.png)

The middle column uses the two-metre survey that already keeps the camera above the ground. One temporary mesh carries the canyons and the two points that extend into the Pacific. It borrows the cliff’s sandstone. The first trial made the rock too straight beside the beach. The final version follows the ledges sampled from the [native shoreline](../../../../bin/coastal_landscape.py) at both ends of the house.

Only a visit to the coast needs these 12,788 triangles. A low orbit clears the north hillside even during a stalled download. A failed download leaves the relief in place. When the full land is ready, the trees, paths and coves replace it in the existing reveal. The new surface receives light without casting a shadow or changing where a visitor can walk.

## Six views, one failed download

I held the request for the 1.51 MB landscape, turned the camera, failed the request, returned to the study and went back outside. The retry succeeded. The six fully loaded frames matched the originals pixel for pixel. These were still views on the desktop with motion reduced.

| Camera radius           | Difference before loading, old | Difference before loading, new |
| ----------------------- | -----------------------------: | -----------------------------: |
| 160 m, facing the house |                          7.592 |                          7.003 |
| 115 m, north            |                          9.356 |                          7.088 |
| 160 m, low over water   |                          3.602 |                          3.414 |
| 196 m, south            |                         18.038 |                          8.745 |
| 200 m, inland           |                         24.854 |                         11.534 |
| 90 m, along the cliff   |                          7.619 |                          6.499 |

Each value is the mean absolute change per red, green or blue channel on a 0–255 scale from the waiting view to the finished one. From inland, much of the open water had to turn into land. Low over the sea the difference was already small. The first drawing still lacks the trees and the texture of the final beach.

## What three reviews caught

- **At the join.** A blue line crossed the north slope in the first comparison. A short return under the lip closes the cut. Look at the upper left of the second row. At pixel (183, 101) the old water colour is gone.
- **At the controls.** The first low orbit stayed inside the survey. Farther inland, a visitor looking down could end up below ground. With the camera constraints on and the radius at 140 m, the eye now sits at 17.66 m while loading and 18.65 m after the retry. On the seaward side it stays at −0.2 m.
- **In the renderer.** The camera grid assumed a minimum pitch of 0.16 radians. The visitor can now look down to −0.35. A ray against the visible rock covers the missing ground beyond the survey. It also protects the northern join, where the last column of the old grid read as water. At 73 m facing north the eye stays at 12.06 m through the swap. The [first step](walk.md) has separate moving-frame measurements.

## Repeat the check

Run [far.cjs](far.cjs) from the repository root with Node, first with `base` for the old view at `01234bedb`, then with `bluff fail` to hold the new view through the retry. [compare.cjs](compare.cjs) checks the six pairs. Keep Docker on port 8080. Original captures and the early trials stay in `C:/dev/site-takeover-worktrees/tools/out/2026-12-25-cel-timing/`.
