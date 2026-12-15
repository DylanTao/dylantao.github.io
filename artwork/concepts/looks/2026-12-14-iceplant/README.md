# Ice plant at three distances

## Question

The [desktop hide test](../../../../docs/evidence/pc-review-2026-12-13/control-b1-and-c1.md#5-c1-change) isolated the orange patch on the cliff. Can someone recognise a low succulent without changing the shape of the coast?

## Plate

![A repeating square of paired leaves with darker joints](../../../../assets/models/home/iceplant.webp)

[Generate the tile](../../../../bin/bake_iceplant.py) · [Place it on the existing mesh](../../../../assets/js/home-scene/iceplant.mjs). The image carries linear values for the renderer. Its red channel also gives the leaves their shallow relief. The material and vertex colour supply the larger copper and green patches.

## Reading

My first pass changed only vertex colour. It left a broad painted surface. A second had too many bright points. The third grows opposite pairs of tapering leaves along short runners. At the rim I could distinguish the tips and the darker gaps. From the sea I could still find the warm patch. From above the straight cut into the sand now looks more conspicuous. The shrub beside it also has leaves that appear detached. Both issues deserve separate geometry checks.

The tile is 512 × 512 and 75,444 bytes. Its projection adds 63,936 bytes of vertex data. It shares one texture across colour and bump, leaving 7,992 vertices and 6,474 triangles. No change to the green mats or the edge.

**After the desktop review.** [Opus chose the new fill in all three views](../../../../docs/evidence/pc-review-2026-12-13/c1-desktop.md). The first blind pair had unequal resolution. The fixed-resolution repetitions supported it. Two shimmer sweeps covered the plant. The sea sweep missed. The [decision](../../../../docs/evidence/pc-review-2026-12-13/c1-decision.md) keeps this fill on supported hardware with the old material as a fallback.

## Record

[bc3fe2760](https://github.com/DylanTao/dylantao.github.io/commit/bc3fe27607194102ba7502539ccd7ac72dd4a849) on main. The laptop holds the full baseline, studies, candidate views, capture script and probes in `.jekyll-cache/visual-qa/c1-dec14/`. Hardware Chromium on Intel Arc, 1280 × 800, standard quality, reduced motion, October 2 at 13:20 Pacific. The three final views loaded the shared map and bump texture without page errors. Both ordinary Rooms runs left the study unloaded. The desktop keeps the independent sealed pairs.
