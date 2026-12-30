# Closing the joint below the beach arch

A 40 cm return covered the original sand wedge, but a view angled up from the beach still showed a bright triangle at the spring of the arch. The outer wall and the underside of the arch needed separate adjustments.

## Which part moved?

Welding exact positions in the decoded portal identifies three distinct pieces. The seaward jamb occupies indices 0–215, its opposite 216–431 and the crown 432–968. The rear 108 vertices of the seaward stone extend 690 mm farther into the bank. Both jamb tops rise 65 mm, keeping the bevels level. This moves 216 upper vertices. All 537 crown vertices retain their positions. Selecting by height and depth alone would also catch 18 points on the crown.

## What the camera sees

The [section test](section.json) uses the Walk camera at the beach approach with a 62° field of view, a 1024 by 640 image and the same orientation as the arch capture. The upper area samples 8,360 pixel centres at x 660–735 and y 193–302. The lower area samples 3,256 at x 655–691 and y 384–471.

| Return | Lift of both jambs | Clear sky through upper joint | Exposed blue side of bluff below |
| -----: | -----------------: | ----------------------------: | -------------------------------: |
| 400 mm |               0 mm |                           173 |                              957 |
| 680 mm |               0 mm |                           173 |                                3 |
| 680 mm |              60 mm |                             1 |                                3 |
| 690 mm |              65 mm |                             0 |                                0 |

The final two samples requested at (690, 226) and (687, 236) meet the portal. The last gap at (685, 221) also closes. A finer check with four samples on each axis still finds no open sky near the joint and ten subpixel hits on the sloping side of the bluff. That surface is solid stone. The counts describe ray intersections before shading.

The second arch at left belongs to the lower vault. Behind the closed gate, the dark area is the pit floor. The same rays see walnut when the car docks. Nine horizontal sightlines from the car at the bottom, midpoint and top of travel still clear the first 10 m toward the sea through the glass.

## Can visitors still pass?

The [walking test](return.json) compares the as-built GLBs with the final joint. Fourteen columns differ in the local field. With three samples per cell per axis, 1,912 of 1,914 previously valid stands retain exactly the same foot height. Two exterior positions require 15.3 or 21.6 cm of lateral adjustment. Both original and both replacement positions still permit a walk to the western pool approach without a blocked step.

The 80 round trips start at the sand, enter the lower gallery, call the empty car, ride up and down and return to the beach. These cover four update rates, two speeds, five lateral offsets and two flat water levels. Every trip passed, with no blocks or wet states and a peak walking step of 119.82 mm. The synthetic higher water level is 50 cm above the mean. This test does not simulate breaking waves.

## Reproduce

Run from the site root with `$dir` set to this folder.

```powershell
node "$dir/section.mjs" assets/js/home-scene/north-cap.mjs
node "$dir/return.mjs" assets/js/home-scene/north-cap.mjs
```

The two runs verified the live `seatShorePortal` against the independently welded reference positions. Both outputs matched the reference results. Omit the module argument for the built-in 690/65 reference or pass `reference 680 60` for the earlier comparison.
