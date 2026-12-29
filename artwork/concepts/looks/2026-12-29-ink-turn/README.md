# The little crosses on the beach

On a slow turn below the lift, small crosses ran along the rock under the bird. I thought Pencil might be drawing the slope too heavily. Turning off the paper grain changed almost nothing. Looking for a break in the slope instead of a step in depth made the landing less steady.

![The same rocks before and after joining the two sandstone surfaces. The row of dark crosses under the bird disappears.](stones.webp)

## Look through one pixel

At pixel (955, 479), the first rock was 2.18 m away. One pixel either side, it was about 2.02 m away. The [two rays in the test](../../../../test/coastal-north-cap.test.mjs) reach the next face through a narrow gap. Pencil outlines the hole on all four sides.

The exporter compressed the two kinds of sandstone separately. At the foot of the cliff the edges have the same x and y, but their z values disagree by 3.28 to 3.56 mm. I moved the bluff edges onto the other rock's grid before building the camera map and reading the seabed. This joins 1,765 points, including 18 that appear twice. No face changed direction or collapsed. The upper cliff has several possible matches in places, so I left it alone.

![The lift landing, two birds and the pencil strokes on the ledge](landing.webp)

## A turn and a return

I kept the eye still, turned by 0.05° eighteen times, held the view for about 1.3 seconds, then reversed those steps and held again. Each run recorded 39 distinct frames at the lift and 39 by the pool. One extra run used constant grain, another changed the slope test. A fourth tried matching the edges. The last one used the final geometry code and rebuilt light. The Pencil shader stayed as it was.

For each pair I projected the new pixel centre into the old camera and sampled the old image there with bilinear interpolation. [The measurements](turn.csv) use the same ten patches across the five runs. A difference over 13 grey levels can come from a silhouette moving across the pixel grid. It does not by itself establish flicker.

On the ledge, the share of those larger changes fell from 0.99% to 0.59%. The middle 90% of values span 43 grey levels, previously 44. On the left shelf the span stayed at 34. The palm and paving measurements held. I still see steps along the metal canopy as the camera turns. I would check that silhouette separately before changing the weight of every outline.

![The pool, post and palm shade used for comparison](pool.webp)

Chromium ran at 1280 × 800 with DPR 1 on the RTX 3080 Ti. The afternoon light, beach lift and eye positions match the [beach](../2026-12-28-beach-path/README.md) and [paving](../2026-12-28-pencil-palms/README.md) comparisons. All ten patches on the last pass have zero difference at the 99th percentile both across the holds and on returning to the same angles. The views, depth and normal readings, scripts and original screenshots stay in `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-ink-turn/`.
