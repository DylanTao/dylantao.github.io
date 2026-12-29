# Under the supper stair

I tried taking [one step back](../2026-12-25-drawings/gallery.webp) to get a better look at the horn through the door. I lost the horn. From a little to the side you can see the walnut by the counter and the stair against the water.

![Before and after from the same place. The vertical stripes above the door give way to the beds in the stone.](approach.webp)

The ceiling had been mapped from above. On the four upright edges the top and bottom of the stone sampled the same pixel. I used the mapping on the jambs for those cuts. [The test](../../../../test/listening-seat.test.mjs) checks all 212 edge vertices and keeps the texture on the other 804 vertices. The trowel marks in the plaster are softer near the door.

## Another seam at night

![On the left the light ends in a straight line at the lintel. On the right it follows the plaster up into the arch.](arch.webp)

The loader separates stone and plaster into two meshes. Both belong to the same room. A fallback in the controller was assigning each piece to the general building lights, so the pendants only lit the lower wall. I kept the lighting group on the parent. The room has the same lamps.

Across 119 columns of the original 1440 × 900 frames, the median brightness difference between points ten pixels above and below the joint fell from 77 to 1 on a scale of 0 to 255. I used x = 220 through 338 and followed the joint from (143, 480) with a slope of −0.179. Correcting the stone and the plaster alone left the jump at 77.

## What the drawing puts in one view

![A step back on the terrace, the bar threshold, the ceiling from the bench and the supper tables from the upper landing.](steps.webp)

The [drawing](../2026-11-21/three-passages.png) puts the horn and supper table close together. I would keep the walk between them. Stepping back 66 cm on the paving clears the edge of the deck for a ray to one table. The stone overhead still shields the other. Farther back the eye is over the pool. Upstairs both rays reach walnut.

## Looking back from the water

![The terrace and listening room from the water, the dark pivot in front of the study, and the reading chair through the high window.](seats.webp)

The walnut seat already runs below the bar window. The bedroom has a reading chair. The deep cedar seats in the [December proposal](../../../../docs/house/sea-front-massing.md#siruis-answer) would be additions. In the study the centre of the proposed bay looks straight at the back of a pivot door. Check its swing before fixing a bench to that wall.

![Construction below the terrace from the centre and from the side. The board impressions are visible in the concrete on either side of the ceramic panels.](bays.webp)

The grey fields beside the three ceramic panels turn out to be the face of the concrete beam, 3.9 m seaward of the origin. I used 150 mm shuttering with 3 mm joints and let the grain disappear first with distance. The cast face and the floor share the existing stone shader. The panels, rock and supports stayed in place. On a 109 × 66 pixel sample to the left of the panels (x 183, y 509), brightness varied by just 0.11 levels before the change. I tried a stronger print (4.10) and kept the softer one (3.29). Those numbers are standard deviations of greyscale pixels in the 14:00 frames.

## Camera notes

December 29, 2026. Chromium with D3D11 on the RTX 3080 Ti, Realistic at high quality, reduced motion and one device pixel per CSS pixel. The scene clock was October 16. For the first two comparisons I stood at (−7.04, 1.601, −4.48) m looking toward (−9.3, 2.5, −8.5) with a vertical field of 76° at 15:12 and 19:48. For the pool I used the [two original camera positions](../../../../bin/coastal_pool_ceramic_saddles.py) with the roof down at 14:00 and 16:43. The study door close-up uses the interior camera. From Outside the terrain lifts that camera over the roof.

The original frames, light measurements, ray hits, alternate finishes and camera scripts are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-supper-stair/`.
