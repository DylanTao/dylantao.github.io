# The edge of the pool

December 28, 2026 · M3 · Workout garden

In the [first close-up](../2026-12-28-courtyard-cascade/README.md) a dark second outline appeared above the stone on the right. Looking down into the pool revealed two problems. Four of the six stones crossed the rim. The water also bent light as if the basin were 55 mm deep. A ray from the surface hit the stone floor after just 7 mm.

![From above, the stones on the left obscure the pool edge. On the right a narrow strip of gravel separates them from the rim.](over.webp)

The six stones now sit in the gravel, at least 35 mm from the rim. One extra point along each edge softens their silhouettes and interpolates the baked light. The nearest leaves had clear roots, yet several blades poked through a stone in the first trial. Those blades now give way to the rocks. The other two gravel beds and the walking surface keep their positions.

![The overlapping stones and ghost edge on the left, the clear waterfall and smaller stones on the right](near.webp)

![Looking back across the planting toward the basin before and after](cross.webp)

## Evidence

Both sides use 13:00 Pacific daylight, the same avatar, a fixed camera and reduced motion. Left is `ba58d032d`, right is the revision. Chromium used the RTX 3080 Ti through D3D11. I also checked the controls at 1440 × 1000, 1280 × 800, 768 × 1024 and 390 × 1000, then dragged and zoomed at phone width. Both runs finished without browser or shader errors.

Draw counts stayed the same in all six matching views. Rounding the stones and trimming the leaves added a net 136 triangles to the garden, or 408–544 rendered triangles including passes. At 1200 × 810 the front view took 1,252 draws. The median of 120 forced redraw intervals after 32 warm-up frames held at 16 ms. The 95th percentile went from 19 to 18 ms. This measures one local desktop, with no claim of a speedup.

The two geometry tests in `test/workout-garden.test.mjs` probe the actual gravel beneath each vertex and check every pair of stones for intersections, along with the leaves. `test/arrival-rill.test.mjs` measures the basin depth against the delivered stone. The garden module adjusts the decorative mesh once while streaming. The original file remains the fallback if the module is unavailable.
