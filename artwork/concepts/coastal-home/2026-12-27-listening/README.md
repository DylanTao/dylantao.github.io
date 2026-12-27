# A turn towards the terrace

## Question · December 27

On November 20 Sirui asked us to compare the house more closely with its drawings. Can a listener see the two horns, the disc, the records and the Pacific as in the [listening room drawing](../2026-11-19/speakeasy-01.png)?

## From the bench

| Facing the cabinet at 15:12                                                                    | Turning towards the terrace from the same seat                                      |
| ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| ![Both horns and the disc appear together. The lift gate is visible at the right.](bench.webp) | ![Afternoon sun scatters across the opening to the sea.](turn.webp)                 |
| **The same turn at noon**                                                                      | **From the other end of the bench at 15:12**                                        |
| ![Blue water is easier to distinguish at noon.](noon.webp)                                     | ![Two bays of records appear beyond the horns. Little water is visible.](wing.webp) |

## What I learned

I would keep the bench where it is. A listener can turn to find the water or slide along the bench to see more sleeves. Pulling back another 55 cm clipped the stone window return.

![The lit shade cuts into the left horn at the bench at 21:00.](night.webp)

At 21:00 the shade overlaps the bottom of the left horn at all three positions along the bench. Light catches the edge of the counter while the stool backs disappear into the wood. Try the lamp a little nearer the aisle and check that the disc stays clear.

I corrected the label on the [earlier study](../2026-12-25-drawings/README.md). The film starts this chapter standing at the Walk position, in Brushwork at 19:48 with a 46° field of view. The seated landmark supplies a fallback when that position is missing. A regression test now exercises both paths. The live cameras and architecture are unchanged.

## Evidence

Local main at `52cc29a15`. Chromium, RTX 3080 Ti, 1440 × 900, reduced motion, 74° study views. From eye `[-9, 1.21, -8.18]` the target moves from `[-12.17, 1.55, -7.49]` to `[-12.17, 1.55, -8.87]`. The far view looks from `[-9.226, 1.21, -9.129]` to `[-12.17, 1.55, -9.02]`. Sightline probes reached two bays of records from that end. The stair and gallery checks showed the upstairs tables clearing the wall from the gallery.

Originals, `seat.cjs`, `noon.cjs`, `night.cjs` and their measurements live in `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-listening/`. See `test/visitor-rails.test.mjs` for the film.
