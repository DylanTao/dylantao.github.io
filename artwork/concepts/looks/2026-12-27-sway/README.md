# One shake at three speeds

## What was moving?

On December 27 Sirui pointed out the odd motion of the drink when he shook the cup. I followed the contents through four alternating sideways movements, then set the mug down.

## The last sip

At 20:00 only seven percent remains. Ice and pearls used to converge on the same point. The nearest two cube centres were 0.102 mug radii apart, although each cube is at least 0.26 radii wide.

| Before                                                       | After                                                          |
| ------------------------------------------------------------ | -------------------------------------------------------------- |
| ![Nearly hidden ice](old-iced-low.webp)                      | ![Ice rests against the floor of the mug](final-iced-low.webp) |
| ![No pearls visible above the near wall](old-berry-low.webp) | ![Two pearls peep out beside the straw](final-berry-low.webp)  |

![Ice shifts towards the handle during the second reversal](final-iced-1.webp)

## What changed

I kept a common 120 Hz clock for the hand and the wave. A floating piece now follows the rising side of the wave with a short lag. Flow slows towards the edge. Neighbours slide around one another, pearls meet the straw at different heights, and the cup floor catches the ice. This is a surface model with rounded contact bounds. The tilted pour still uses the existing paths over the rim.

The trial started with 90% of a mug. Figures below give the percentage of a full cup left after the same gesture. Even across 120 frames per second the old layout held the pieces in formation. In the new run the distance between a pair of cubes changed by as much as a fifth of a mug radius.

| Drink           | Previous 30 Hz | Previous 60 Hz | Previous 120 Hz | All three after |
| --------------- | -------------: | -------------: | --------------: | --------------: |
| Iced coffee     |          74.53 |          73.53 |           73.39 |           73.62 |
| Strawberry boba |          80.39 |          79.73 |           79.49 |           79.58 |

## Evidence

Local main against `84c50ad75`, Chromium on the RTX 3080 Ti. `shake.cjs` replays the actual animation callback with four ±60 CSS pixel offsets at 200 ms intervals. The cup was held upright at 07:30. I also tested a nearly empty cup. I repeated the replay after adjusting the straw contact for each pearl’s submerged height.

Preparing the paper and desk in stages leaves both spill layers identical in 24 captured frames. [Timing trials](timing.csv) on the preceding build with the same grid in each pair show mostly lower setup cost. First contact still exceeds the 2 ms target. CPU throttling at 390 px cannot establish phone performance. The original timing runs had variable grid sizes. I retained those separately. No conclusions about GPU speed follow from the callback times.

Full captures, scripts and intermediate measurements are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-sway/`. See `test/home-desk-ice-render.test.mjs` and `test/home-desk-spill.test.mjs` for the repeatable checks.
