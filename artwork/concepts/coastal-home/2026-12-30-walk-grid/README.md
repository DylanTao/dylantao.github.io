# The first step

December 30, 2026 · Walk on the Windows desktop · [Previous edge study](../2026-12-28-walk-edges/README.md)

The first map answers a small question. Can I stand at the entrance? A second pass adds the rooms, the rest of the paths and the cliff. The same worker does both. This visit delivered 56 meshes at first and 860 by the end, with 814,877 triangles and 17,812,409 samples in the full map.

## Which side is longest?

A sweep starts along the longest side of a triangle. The old worker measured all three sides to decide. Squared distances give the order for clearly separated sides. I keep the original measurement for every possible winner, including near ties within one part in a trillion of the largest squared length. An extreme or tiny value takes the original path too.

The area of a triangle also tells us when the tip is very close to the base. If the squared area test puts it safely below the first row boundary, the sweep needs just one interval. On the boundary it still measures the height. A separate run counted 1,889,637 calls to `Math.hypot` in place of 4,343,586. The number and spacing of ground samples stayed the same.

## Check the feet first

[Both maps](fresh.cjs) matched byte for byte on every visit. Each has 20,061,678 bytes covering the bottom and top of each interval, its surface and each column count. The counters for samples, overflows, triangles and meshes matched too. [A second check](corners.cjs) puts 73,728 skinny, nearly tied and degenerate triangles through 96 maps and rotates the vertex order. All matched.

I first used the earlier replay, which keeps a pair of workers alive. A candidate that looked quicker for the whole map also made the nearby median a little slower. A visit creates a fresh worker. I switched to one per visit and repeated the test on the compiled module with the simpler comparison.

| Chromium 145, fresh worker         | Earlier median | New median | Faster pairs |
| ---------------------------------- | -------------: | ---------: | -----------: |
| [Compiled, entrance](cold-min.csv) |        36.4 ms |    35.3 ms |     14 of 18 |
| Compiled, full map                 |       496.7 ms |  440.75 ms |     18 of 18 |
| [Source, entrance](clear-raw.csv)  |        37.6 ms |   35.25 ms |      9 of 12 |
| Source, full map                   |         500 ms |  445.75 ms |     12 of 12 |

Each series starts with an warmup comparison (pair zero in the CSV), then alternates the order. Time runs from receipt of the geometry in the worker to producing each map. It excludes downloads, shader compilation, the time for the worker to start, and the return trip. A separate Intel driver and a phone still need an end-to-end visit.

## Repeat the entrance

From the site root, start the local Jekyll container on port 8080 and use its bundled compiler. [Capture](capture.cjs) stores the two batches of geometry in the test profile under `.jekyll-cache/pace`. The earlier worker is read from `4576265c6d`. A new visit can bring in a different mesh count.

```powershell
$journal = "artwork/concepts/coastal-home/2026-12-30-walk-grid"
node "$journal/corners.cjs"
node "$journal/capture.cjs"
node "$journal/fresh.cjs" --compiled --count
$env:PAIRS = "18"
node "$journal/fresh.cjs" --compiled
```
