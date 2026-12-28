# While the house downloads

December 28, 2026 · W2

Preparing both versions of the [first drawing](../2026-12-28-first-draw/README.md) helped. What if the browser submitted those programs and the haze even earlier, while the house downloaded?

I tried that in Chromium on this Windows PC, with D3D11, a new browser per visit and reduced motion. All six visits restored the light cache. The camera, avatar and afternoon were the same. Each pair produced the same pixels. The program counts match too. They include programs for later use, so I checked how many the renderer had used at capture.

| Visit                   | Usual order |  Earlier | Programs linked | Used |
| ----------------------- | ----------: | -------: | --------------: | ---: |
| Photoreal               |    18.235 s | 18.374 s |             160 |   77 |
| Cosmic cel, early first |    20.796 s | 20.174 s |             168 |   84 |
| Photoreal, early first  |    19.371 s | 19.007 s |             160 |   77 |

[Measurements](programs.csv) include the longest gap between animation callbacks. It grew in two pairs. Keep the current order. A more convincing trial would need a repeatable improvement across both looks and a check on hardware with fewer cores.

The local archive in `site-takeover-worktrees/tools/out/2026-12-28-first-programs` holds the raw links, images and scripts. `link.cjs` traces the built site. `trial.cjs` serves the source of the controller and shader queue in both conditions. Set `VISIT_TAG` to `early` or `regular` and pass the look as the argument. `table.py` compares the captures and counts draws. The source was `b466669a3`.
