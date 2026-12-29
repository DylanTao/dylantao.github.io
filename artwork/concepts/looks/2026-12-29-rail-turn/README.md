# The rim above the lift

The rock [under the bird](../2026-12-29-ink-turn/README.md) holds together on a turn. The thin metalwork just above its head still looked as though the pencil was lifting off the page.

![The lift before and after, enlarged twice. Follow the two rails running up to the right and the curve above them.](rail.png)

## What moved

I aligned successive pictures by the angle of the camera. The strongest differences were on the canopy edge, two small diagonal rails and the cluster of bars at the back. They are red in the comparison. The hatching inside the arch is comparatively quiet.

![A map of changes during a turn, with the original above and the revised view below. The red bands are finer on either side of the arch.](turned.png)

The old pencil looked at the four adjacent pixels. I tried putting less graphite on the page when just one neighbour differed. The drawing flickered a little less and the lines got fainter.

Instead I kept the full stroke on a straight edge. When an edge touches just one corner of a pixel, it now leaves a fifth of a stroke there. Two opposite corners count once. [The rendering test](../../../../test/coastal-transport-rendering.test.mjs) compares both diagonals and both straight lines. The chalk drawing keeps its four original samples.

| Landing, 205 × 124 pixels | Changes over 13 levels | 99th percentile change | Contrast |
| ------------------------- | ---------------------: | ---------------------: | -------: |
| Original                  |                 6.912% |                  36.46 |    82.05 |
| Lighter line              |                 6.610% |                  34.52 |       78 |
| Diagonal samples          |                 5.712% |                  34.79 |       82 |
| Served files              |                 5.712% |                  34.79 |       82 |

Contrast is the difference between the 95th and 5th percentiles of brightness. The [ten samples](turn.csv) follow the same turn, pause and return as the [earlier comparison](../2026-12-29-ink-turn/README.md). In the final run the four holds lasted 1.25 to 1.29 seconds. The 99th percentile difference at rest and on revisiting the same angles was zero in each sample. The straight suspension cable still shifts a pixel at a time.

## Cost

Chromium, RTX 3080 Ti, D3D11, 1280 × 800. On the same beach picture I drew the pencil layer 24 times, read back one pixel to wait for the result and divided by 24. I alternated which version went first. Across 24 pairs the medians were both 0.125 ms. The 90th percentiles were 0.54 and 0.58 ms. In an earlier 20-pair trial the medians were 0.33 and 0.38 ms. These elapsed times include the readback. They cover just the drawing pass on this PC. The cost on a phone is still unknown.

Both middle frames contained only greys. The two full turns, crops, timing trials and scripts are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-rail-turn/`.

## Different answers in the same house

The two lamps in [Realistic](../../coastal-home/2026-12-29-terrace/README.md) soften in glass. [Cosmic cel](../2026-12-27-ridge/README.md) keeps the outline of the ridge against the evening sky. [Field notes](../2026-12-28-fine-joints/README.md) draws the joint in the paving. [Silkscreen](../2026-12-28-screen-figure/README.md) separates hands from keys with a second ink. [Brushwork](../2026-12-27-kelp-paint/README.md) follows the kelp below the surface. [Thermal](../2026-12-28-reef-thermal/README.md) lets you pick out the fish without warming them up. The comparison here finishes the desktop detail pass with Pencil.
