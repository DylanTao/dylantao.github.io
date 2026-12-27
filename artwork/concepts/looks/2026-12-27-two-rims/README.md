# Across two rims

December 27, 2026 · Desk, M2

## The question

“Why is there no boba dropping out?” Sirui asked on December 27. He also wanted the drips and ice falling past the desk edge to feel convincing. By this pass pearls already landed on the paper. Could you follow one all the way from the tea?

## Two moments in the same gesture

| Before the first ice cube leaves                              | Same point in the pour, with the cubes still in the mug   |
| ------------------------------------------------------------- | --------------------------------------------------------- |
| ![A tipped mug with an apparently empty surface](before.webp) | ![Ice approaching the low side of the opening](turn.webp) |

| Early trial, with the ice fixed                                | The drop stretches from the wet edge                        |
| -------------------------------------------------------------- | ----------------------------------------------------------- |
| ![The dark strip ends above a floating bead](edge-before.webp) | ![Coffee joins the wet edge to the hanging drop](edge.webp) |

![A pearl at the rim of the mug, with others still inside and three in flight](tea.webp)

The two comparisons use frames 106 and 121 of the same hand motion, replayed at 60 steps per second. Chromium drew the first pair at 1440 pixels wide and the second at 390, both at double pixel density. The cup’s resting place and the old stain vary between visits.

## What changed

My reading was that the eye lost the piece twice. The ice shrank away as the mug tipped. Pearls still in the cup disappeared as it passed horizontal. A cube or a pearl now rolls towards the low point and reaches its release position at full size. Each leaves according to how much of the serving remains. The ceramic can hide a piece. A partial pour can carry it back. This is a guided path inside the mug. The separate simulation takes over for flight, impact and collisions with Duh.

Both ends of the pouring stream round off where drops separate. At the desk, a pair of separate shapes could leave less than a pixel of coffee between them. A single surface now stretches back onto the paper. Its neck thins as the drop grows heavy and reaches the release time. The shadow follows the wet edge. The timing of the fall and the amount of liquid stay the same.

## Checks on main

- The replay covered iced coffee, iced matcha, strawberry tapioca and mango agar. Each tea released twelve pearls. The ice tests followed five different pieces through the opening and checked their launch angle.
- Eight seeded pours at two desk depths and four viscosities matched the earlier simulation at all 1,440 steps. This checks the film, water, damp paper, stain, ring, totals and all 32 released drops. The shape of the hanging drop deliberately changed.
- In two alternating desktop pairs during the ice pass, a second drink skipped both layer preparations in the earlier version. Both ran again before contact in the revision. The first wet frame of the first pour took 3.9 and 3.5 ms before, 4.2 and 3.4 ms in the trial. These are CPU timings from Chromium on the RTX 3080 Ti desktop. The overlap gives no clear speed gain. Keep the 2 ms target, laptop run and real pour comparison open.

The original captures, trial scripts and measurements are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-two-rims/`. See `motion.cjs`, `pour-check.mjs` and `second.cjs`. The final desktop and touch replays are in `finalWide/` and `finalCup/`.
