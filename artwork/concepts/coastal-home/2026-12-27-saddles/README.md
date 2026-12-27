# Three stools in the dark

From the bench I could see the light on the counter and the rims of the horns. Along the front of the bar, three dark shapes ran into the walnut. In the [room drawing](../2026-11-19/speakeasy-01.png) you can follow each curve of the leather.

![The old cordovan above, the new saddle hide below, at 21:00](seat-backs.webp)

More light from the parchment lamp helped the first seat. A second trial lit the whole row from the vault and changed the floor and speakers with it. I kept the lamps as they were. Only the three seats and their backs take the lighter, slightly smoother hide. The record sleeves and cushions keep the dark cordovan.

![The same stools at 15:12 and 21:00](seats.webp)

## What changed on screen

Each number is the median luma in a fixed 9 × 9 patch in the original 1440 × 900 PNG, on a scale from 0 to 255. [Read the pixels](read.cjs) uses the same five positions in all three frames. These readings describe the displayed colours, not the power of a lamp.

| View         | Near back | Middle | Far back | Walnut | Left horn |
| ------------ | --------: | -----: | -------: | -----: | --------: |
| 21:00 before |      5.55 |   4.77 |     1.99 |   7.55 |    100.52 |
| 21:00 after  |     28.01 |  21.10 |    13.33 |   7.55 |    100.52 |
| 15:12 after  |     94.43 |  97.51 |    90.44 |  59.34 |    132.39 |

![The bench, standing view and two other seats at night](views.webp)

The [counter lamp](../2026-12-27-lamp/README.md) still clears the left horn. Both hours use the same five cameras on the Windows RTX desktop in Chromium at standard quality. The extra view looks from (−9.04, 1.33, −8.87) towards (−11, 0.72, −7.82) with a 58° lens.

## The model

Local main from `c818c8bc9`. The [fit](fit.py) applies the finish in Blender 4.5.9. The [delivery](deliver.py) takes just the material and its 64 × 64 grain from that export. Both meshes keep their original names, positions, UVs and baked lighting. The old 841,364 binary bytes remain intact. The room pack grew by 6,532 bytes. The static light cache was rebuilt. No new lights or mesh draws.

The five full-size views, camera readings, intermediate models, earlier lamp and vault trials and the original model are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-saddles/`. Run `node read.cjs` with that directory as its argument to repeat the measurements.
