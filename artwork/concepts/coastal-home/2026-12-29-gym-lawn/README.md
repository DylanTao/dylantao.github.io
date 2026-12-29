# Where the gym lawn meets the water

December 29, 2026 · `work/gym-lawn-1229` · [Garden joinery](../../../../assets/js/home-scene/deferred/garden-joint.mjs)

The gravel around the sedges ended in a raised oval. From above, the lawn cut into one side of it. From the mat, a strip of white paving separated it from the water.

| Before                                                               | After                                                                                                 |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| ![An oval of gravel lies between the basin and the lawn.](oval.webp) | ![The planting extends to both sides of the basin. A curved metal edge traces the grass.](inlay.webp) |

![The inlay follows the existing lawn and wraps the fountain.](plan.webp)

The new sloped sill follows the 38 corners of the existing turf. The planting bed covers the original mound and keeps the sedges and stones in place. Behind the fountain, a timber screen fits the 30 mm gap between the basalt and the wall. The first version stood too tall and lined up the new plants like a fence. I lowered the screen and grouped the new shoots around smaller stones. A final close view showed streaks on their steep sides, so each face now takes its grain from the nearest projection plane.

![View toward the gym from the pool side.](approach.webp)

## Checks

The [geometry test](../../../../test/garden-joint.test.mjs) checks all 16 corners of the old island, the join along the trough, the four sides of the lawn, the wall clearance and the empty space above the mat. The original walking surfaces retain their coordinates. The extra mesh uses the gravel tile already loaded with the garden. It has 2,788 triangles and no per-frame update.

Six fixed Chromium views at 1200 × 810 and 4:15 pm Pacific showed three additional draws from the pool and four elsewhere across render passes. The scene reported 8,364 or 11,152 additional submitted triangles respectively. Pencil retained the screen and planting, though the sheet of water lost contrast. This change leaves the water material alone.

The comparison used the same bronze rim in both views, loading the optional garden finish through a request override on port 8080. Full images, intermediate versions, the capture script and frame reports remain in `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-gym-lawn` under `before`, `first`, `second`, `final` and `proof`. The images here use `before` and `proof`.
