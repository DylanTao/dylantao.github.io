# Where can the coast lose triangles?

A faster draw of one cliff helps a visitor if the whole view arrives sooner and the switch stays out of sight. I checked both conditions and kept the current meshes.

## Look at the edge

![The edge of the sandstone at the outward switch](../2026-12-27-far-flight/edge.webp)

![The change in the outline of the tree during the approach](../2026-12-27-far-flight/tree.webp)

The house shell changed since [the distance trial](../2026-12-27-far-flight/README.md). I compared the four compressed geometry streams and their transforms with the study revision. All four match. The static triangle index code also matches.

| Input            | Triangles before the index pass | Compressed geometry bytes |
| ---------------- | ------------------------------: | ------------------------: |
| Coast foundation |                          64,065 |                   149,984 |
| Carved mainland  |                          62,979 |                   146,279 |
| Leaves           |                           3,072 |                    29,589 |
| Light leaves     |                             768 |                     7,755 |

In the [saved observations](../2026-12-27-far-flight/rows.json), none of the four held stone switches moved any channel by more than 32 levels. The two changes of the leaves crossed that threshold in 55 and 82 pixels. Each control stayed within one level. The leaf edge changes against the sky.

## What the visitor would pay

I checked 1,008 recorded intervals. The gentler change adds 76,729 bytes ahead of any request costs. On the RTX desktop the median offshore frame stayed at 49 ms. Farther out it moved from 49 to 48 ms. On [integrated graphics](../2026-12-27-intel-coast/README.md) the medians improved about 2%. The 95th percentile rose in one view and fell in the other. These are measurements from the December 27 trials. A byte check cannot establish present-day frame rates.

The [lamp comparison](../2026-12-24-lantern-roundtrip/README.md) also favoured the original mesh. Its paper responded when the light changed. The frozen splats kept illuminating the card with the source off. The result applies to that lamp. A separate cliff trial (Y24) remains conditional on a mesh losing the outline. The gentle cliff preserved it.

## What would change the choice?

Reopen 3D-C if the two cliff draws consume enough of a full frame for a change to improve the walk, or if a new index stream changes the cost. The [glass and water review](../2026-12-28-walk-glass/README.md) found a substantial cost in the second camera pass. It also found areas where removing the pass changes the surface. W2 remains open.

Run `python artwork/concepts/coastal-home/2026-12-28-mesh-choice/review.py` from a checkout containing `f5b6d7c2d`. The check compares the four current primitives with that revision, then reads the archived intervals and controls. Run `node --test test/coastal-furniture.test.mjs test/coastal-quality.test.mjs test/coastal-entrance-cull.test.mjs test/static-triangle-index.test.mjs` for the 42 local checks of detail changes, quality recovery, visibility and geometry. Neither command changes the delivered scene.
