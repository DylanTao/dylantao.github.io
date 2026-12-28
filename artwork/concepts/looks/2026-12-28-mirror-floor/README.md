# The view from below

December 28, 2026 · E1

From the surface of the Pacific the house has a second viewpoint. Its eye sits as far below the sea as the visitor's eye is above it. From there the underside of a stone floor can cover a whole room.

The [earlier size test](../2026-12-27-plates/README.md#what-we-would-lose-in-the-water) lost part of the reflection. This time the decision comes from four solid floors in the reflected view. Keep a mesh if even one corner of its bounding box might show. A missing floor, a cut through the floor or a face that reaches the waterline cannot hide it. Shadows still use the original list.

![Offshore, in the cove and at the shore. The three cameras used for the draw timings.](three-waters.webp)

## What changed in the water

I compared the mirror's colour and depth buffers at [31 positions](positions.csv) in a 2560 × 1440 Realistic scene. At each position I drew the mirror, tried the change, deliberately removed too much, then restored the original. The positive control changed colour and depth every time. The proposed draw and the restored draw matched the original every time, including angle nine.

The first prototype walked the whole scene once to find objects. It passed with a 1280 × 720 mirror. The smaller implementation reuses the [entrance visibility test](../../../../assets/js/home-scene/entrance-cull.mjs) on the [mirror camera](../../../../assets/js/home-scene/reflection.mjs). It passed with the standard 853 × 480 mirror. I also checked the compiled local site at these three stops and angle nine. The live pass skipped 174, 147, 222 and 78 draws respectively.

## Time for a complete frame

Chromium on the RTX 3080 Ti. I kept the clock at noon in La Jolla on December 10 and the canvas at 2560 × 1440. Each version took every position in a group of four equally often. After warmup, 64 draws per version at each stop, then another 64 in reverse camera order. The [measurements](times.csv) include all slow frames. The measurements cover fixed cameras. A live walk will have different costs.

| View      | GPU median before (ms) | After | GPU 95th percentile before (ms) | After |
| --------- | ---------------------: | ----: | ------------------------------: | ----: |
| Offshore  |                  47.13 | 47.09 |                           54.94 | 54.46 |
| Cove      |                  40.87 | 39.27 |                           49.76 | 46.29 |
| Shore     |                  41.15 | 39.33 |                           46.54 | 44.48 |
| All three |                  42.72 | 41.61 |                           52.34 | 51.47 |

The cove and shore improved in both runs. Offshore, the median barely moved and the second run was slightly slower. Looking only at the mirror, the offshore 95th percentile rose from 27.04 to 27.79 ms. Across all three views, CPU submission for a complete frame went from 38.5 to 38 ms at the median. Keep the change for the nearer views. The default outside view still needs work.

The scripts, individual readings, discarded timing order and saved frames are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-28-mirror-floor/`.
