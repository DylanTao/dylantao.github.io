# When a fish turns on the spot

December 29, 2026 · Little La Jolla

I watched the silver fish in the middle of the [shelf swim](../2026-12-28-shelf-shoal/README.md). At 4.35 seconds one of them barely moved, then turned almost a quarter of a circle in a single frame. The shoal was carrying it one way at almost exactly the speed it was swimming the other way. I slowed the drift of the group and kept each fish’s own beat.

![Two frames of the old turn above and the same two moments below. The smaller fish above the nearest one changes direction abruptly only in the upper row.](turn.webp)

I held the camera at x −6.25, z −54.835, looking across the middle shelf towards positive x. The upper pair shows the fish above its larger neighbour facing right, then left. Below, both swim towards the left. The slower drift shifts the whole group across the frame.

I compared ticks 261 and 262 at 60 Hz in Chromium on an RTX 3080 Ti. The 1440 × 1000 view above uses a 31° lens at 4.29 m below the waves. A second pass at 390 × 1000 in touch emulation uses 62° and 4.73 m to follow the compact group. Both use October 23 at 1 pm Pacific. I forced the camera and water clock for the comparison, holding everything except drift timing constant within each pair.

## Three passes

I sampled every silver fish in open water for two minutes at 60 Hz. I measured the angle between successive nose directions from the drawn instance matrices. In a separate pass I put the swimmer at each fish’s position at 3.6 seconds and measured the largest step as it turned aside.

| Version       | Largest turn, full | Largest turn, compact | Longest passing step, full |
| ------------- | -----------------: | --------------------: | -------------------------: |
| Earlier drift |             87.88° |                77.02° |                    3.06 cm |
| Wider turns   |              1.81° |                 1.61° |                    3.59 cm |
| Slower drift  |              1.44° |                 1.43° |                    3.43 cm |

The wider turns pushed one fish past the existing 3.5 cm limit. Slower drift leaves the group’s range and the swimming circles intact. The same six draws still carry the reef.

Run [measure.mjs](measure.mjs) with Node from the repository root to reproduce the [measurements](results.csv). It reads the earlier path from local commit `f7cafaa65` and uses a level bed below the fish to isolate steering. The 60 Hz sampling interval describes the replay. It does not measure browser speed or physical phone performance.
