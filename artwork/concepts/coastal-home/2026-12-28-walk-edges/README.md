# The length of a stair edge

December 28, 2026 | [W2](../../../../docs/todo.md#w2-speed) | Windows PC | baseline `92cf65f51`

Walk builds [two maps at the entrance](../2026-12-28-field-start/README.md). The first needs 56 meshes around the visitor. The second covers all 866 meshes that arrived on this visit, with 808,981 triangles and 17,774,103 surface samples. I wanted to keep the steps, handrails and cliff exactly where they were.

## Measure an edge once

The worker measures three edges to decide whether to subdivide a triangle. It measures all three again to choose the direction of its sweep, then measures the longest edge a third time.

The worker already knows the triangle's bounds. When each span is at most half the split threshold, even the diagonal of the enclosing box falls short of the threshold. I skip the first three measurements in that case. Larger triangles retain the exact length test, including edges that run diagonally through several axes. Every sweep reuses the length it chose.

In a separate counting run, the number of calls to `Math.hypot` fell from 7,177,044 to 4,317,685 for the complete map. The worker kept the same grid and sample spacing.

## What changed at the gate

I recorded the actual worker messages at the main entrance in Chromium 145.0.7632.6, then replayed them with drawing disabled. The [28 pairs](runs.csv) include a four-pair pilot and two rounds of twelve. Order alternated within each round. Pair zero warmed both workers and is excluded from the medians. Timings start with a fresh field and include copying the snapshot arrays. Loading, messaging, comparisons and drawing are outside the timer.

| Snapshot                   | Before, median ms | After, median ms | Faster pairs |
| -------------------------- | ----------------: | ---------------: | -----------: |
| Nearby                     |             61.90 |            59.65 |     20 of 28 |
| Complete, including nearby |            734.20 |           645.05 |     27 of 28 |

The nearby map took longer in three of the four pilot pairs. The complete map improved in every pair of the two longer runs. This supports the change for the worker. The wait to start walking and frame pacing beyond the gate remain open.

Each replay compared every byte of both maps with the original, including both height limits, surface materials and interval counts. All 40,123,356 bytes matched, as did the triangle, sample, mesh and overflow counts. The [split tests](../../../../test/coastal-walk.test.mjs) check all three choices of longest edge, an edge exactly at the threshold, a vertical wall and a triangle that collapses to a point.

## Repeat

Run from the repository root with the local site open at `http://127.0.0.1:8080` and Playwright Chromium installed. [Capture](capture.cjs) keeps the worker messages in a dedicated browser profile under `.jekyll-cache/pace`. [Replay](replay.cjs) uses those messages for twelve timed pairs or one separate counting pass. A new visit may load a different number of meshes.

```powershell
$journal = "artwork/concepts/coastal-home/2026-12-28-walk-edges"
node "$journal/capture.cjs"
node "$journal/replay.cjs"
node "$journal/replay.cjs" --count
```
