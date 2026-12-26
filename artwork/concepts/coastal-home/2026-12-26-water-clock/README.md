# What repeats in the water

December 26, 2026 · 3D-D · Windows PC

The bath has a fixed grid. At an open face, the velocity across the flow is always measured halfway between four neighbours. The solver can go straight to those neighbours and apply the same four weights. The point a current came from still moves every step and still uses full interpolation. The scan for the fastest current now reads the arrays by index. Both changes keep the original stability limit.

![The bather seated in the pool at night with the lamp in the foreground](arrival.png)

The default arrival can choose a different animal each time. Even after fixing the animal, the camera positions differed by less than a trillionth of a metre and two colour channels differed by one level. The [fixed camera comparison](arrival.cjs) sets the same character, angle, distance and clock on both visits. Every pixel in the 497 × 411 view above matched. The moving water has its own test below.

## A moving hand

[The Chromium comparison](compare.cjs) used the same submerged hand as the pool stroke test. It compared every bit of the water depth, both velocity fields and the four-channel surface texture across 1,080 frames. The circular basin ran at 40 × 40, 35 × 44 and 64 × 64. A rectangular basin also ran at 40 × 40 to put water against the grid edges. The obstacle left after frame 134. Every frame matched. Comparing the same drops with and without the hand in the circular 40 × 40 basin gave a peak difference of 6.39 mm.

In a separate timing run on this PC, each pair alternated which solver ran first. The table gives median milliseconds of CPU work per simulated frame over 12 pairs of 150 frames at a 60 Hz step. The hand acts for the first 120 frames of the second case. The measurements exclude drawing, texture uploads and the rest of the room.

| Input            | Before | After | Faster pairs |
| ---------------- | -----: | ----: | -----------: |
| Drops            |  0.409 | 0.330 |     12 of 12 |
| Drops and a hand |  0.785 | 0.651 |     12 of 12 |

## An eight-second loop on the Pacific

[The sea comparison](sea.cjs) samples a 24 × 12 grid in local ocean coordinates at 24 times a third of a second apart. Three of the ten waves keep their heading and height all day. Even those waves keep moving. The table gives absolute differences in height, in millimetres, across 6,912 comparisons per row. The wind changes from the scene's 3 pm setting to midnight at the same wave phase. The second footprint is the 1.1 m filter used for the incoming swell at the surf boundary.

| Footprint | Change              | Median | 95th percentile |
| --------- | ------------------- | -----: | --------------: |
| Point     | Eight seconds later | 133.84 |          319.07 |
| Point     | Other wind          |  15.83 |           43.48 |
| 1.1 m     | Eight seconds later | 119.99 |          264.71 |
| 1.1 m     | Other wind          |   5.69 |            9.38 |

Keep the existing precomputed spectrum coefficients and footprint filters. The fixed eight-second loop would jump at its seam. These samples cover the analytic sea before the shoreline simulation. They do not measure a swimmer or a rendered wave crest.

The [clifftop study](../2026-12-26-first-picture/README.md) found a similar problem with the wind in the leaves. The [duvet study](../2026-12-25-duvet-normals/README.md) kept the fabric responsive to the occupant. Together these finish the comparison of what can repeat on the current site. Motion for new clothing remains a separate proposal.

## Repeat

With the local site running on port 8080, run the following from the repository root.

```powershell
node artwork/concepts/coastal-home/2026-12-26-water-clock/compare.cjs
node artwork/concepts/coastal-home/2026-12-26-water-clock/sea.cjs
node artwork/concepts/coastal-home/2026-12-26-water-clock/arrival.cjs
```

The browser comparison reads the earlier solver from `ad2799a10` and the current file from the checkout. The Windows trials and observations are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-26-water-clock/`.
