# Three views, ten drawings

The [lab](../../../../bin/compare_coastal_revisions.cjs) photographs the house from the sea at noon, the open section in the late afternoon and the living room at night. It uses the same camera vectors and sun angles across both builds. The first pass let the page keep its noon colours all day. Even at 9 pm the drawing of the room sat on a white page. The second pass matched the page to the hour as well.

![The seven public looks from the three fixed cameras](public.webp)

Read across each row from noon to night. From the top, the rows show Photoreal, Cosmic cel, Field notes, Graphite noir, Brushwork, Thermal print and Silkscreen. The three extra lab drawings are Cartoon, Woodblock and Watercolour study.

## A drawing without the menu

The Silkscreen coast failed the original eight-colour check as soon as I hid the controls. Of 1,620 sampled pixels, 299 were paper. The rest fell into five inks with 588, 546, 89, 49 and 49 samples. That is a full print. The [revised check](../../../../docs/coastal-comparison.md#december-25-2026) asks how much of the picture each ink covers. A blank print with a handful of ink flecks fails.

## What changed at night

![The evening lounge in the two builds, with the earlier one on the left](night.webp)

Photoreal, Graphite noir and Silkscreen each see the same empty room. In the old Photoreal picture a floor shadow lies directly below the burning logs. Now light reaches the carpet and picks out the separate cushions. Graphite lays chalk over the same weave. In Silkscreen the pool becomes a flat yellow oval. The eye goes there before it finds the flame. Its size deserves another look when framing a seated figure. [In the closer view](../2026-12-25-light/README.md#drawing-the-same-room) the hands and eyes still read.

## What reached the browser

I compared the December 13 local output with the December 25 Docker build of the room lighting and drawings committed in `b1ea4ffdc`. The second build predates the slider event fix. Both used the same local static server and base path on separate loopback ports. The older build has no verified source revision. The [measurements](measures.json) identify both served manifests, module receipts, browser, GPU and captures.

Eight wildlife models accounted for 238,055 bytes of the difference by Ready. The scene can still fetch the animals later. These measurements describe the first requests on this visit with one pinned arrival, using gzip level six for each unique file. The budget test separately covers the costliest first view.

## At native 2K

The table gives the moving Photoreal samples. Each row gives the median frame interval for the older and newer build in order, in milliseconds. Each camera ran for six seconds. The order was always older first.

| Run                                      | Coast, earlier | Coast, later | Lounge, earlier | Lounge, later |
| ---------------------------------------- | -------------: | -----------: | --------------: | ------------: |
| Initial page palette                     |          116.7 |        100.0 |            66.6 |          50.1 |
| Matched page palette, incomplete stills  |          133.4 |        150.0 |            33.4 |          49.9 |
| Matched page palette, ink coverage check |          133.4 |        133.3 |            33.4 |          33.4 |

The newer build drew faster in the first run and slower in the second. Other local work was in progress during some samples. These timings give no reliable overall speedup. The last comparison found 4,468 draws per frame outside and 1,229 in the lounge in the newer build. Check the cost of drawing the land a second time for the sea, especially when the interval exceeds the [90 ms limit](../2026-12-25-mirror/README.md) for sharing a reflection.

The observed first-scene total held at 4,101,085 bytes in the earlier build and 3,835,754 in the later build across all three visits to each. A smaller first request list did little to move the cold start. In the last run the two clicks took 24.43 and 24.56 seconds to reach Ready in this browser.

## Replay

Use the [comparison command](../../../../docs/coastal-comparison.md) with two frozen builds. The original PNGs, cold request lists, camera checks and timings are under `tools/out/20261225-light/compare1`, `compare2` and `compare3` on the Windows PC. The middle run recorded both moving views before the print failed its old colour test. The final run uses the revised coverage test and hides the corner appearance control as well as the navigation. The uncompressed RGB comparisons use the last run only.
