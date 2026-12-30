# From the books to the bluff

The narrow line behind the table is a plaster surface. The strip below the terrace is the cliff. Both are easy to overlook in the full room.

![The independent WebGPU frame with the room, books, stone and terrace. A dark blue silhouette marks the unresolved bird.](sediment/stone.png)

This is one 640 × 360 camera before the window glass. The [display transform](../2026-12-30-shelf-wide/view.cjs) keeps incomplete pixels dark blue. No WebGL color fills the silhouette. Every stage tests all 921,600 opaque draw IDs. The color test covers four samples per complete pixel, plus supported samples on incomplete pixels. It requires a maximum linear error of 1/1024 both before and after half storage, and in each of two lighting states.

| Last addition                                       | Draws | Samples with color | Complete pixels |
| --------------------------------------------------- | ----: | -----------------: | --------------: |
| [Terrace](../2026-12-30-shelf-wide/README.md)       |    15 |            811,908 |         201,589 |
| [Lime plaster and trim](lime/lime.json)             |    17 |            836,327 |         208,134 |
| [Books, celadon and cedar](books/lime.json)         |    24 |            839,712 |         209,122 |
| [Arrival wall, cliff and bluff](sediment/lime.json) |    27 |            906,347 |         226,397 |

The [plaster shader](lime/lime.wgsl) blends three directions of trowel strokes using the surface normal. The burnished patches smooth the reflection. The other objects reuse the existing lighting and material paths, with geometry, vertex colors, normals and material parameters from the delivered meshes. The [coast preparation](sediment/geology.mjs) applies the same shore and pool adjustments as Walk, then checks position and index bytes against the capture.

The [sandstone port](sediment/sediment.wgsl) handles only the dry branches for this camera. The [bounds](sediment/proof.json) include parent triangles and a margin for neighboring samples. A different tide or camera may require shells, grass and wet rock. The renderer still needs the [moving gull](../2026-12-30-shelf-gull/README.md), glass and the final image processing. These results say nothing about speed on a visitor's device.

## Which way is down?

The first cliff test passed, yet the error on the underside was much higher than on the wall. The comparison reflects clip Y before rasterization to keep WebGL row order. Reversing the two screen derivatives again flipped the underside normal. Keeping their original order brought the peak error on those 144 samples from 0.0009065 to 0.00000054. [The isolated test](sediment/direction.json) changed 142 samples. The other two sandstone draws kept their original peak errors.

## Reproduction

Run `python verify.py` here for the archived checks. For the four GPU passes at each stage, use the saved [wide run](../2026-12-30-shelf-wide/README.md), including its unformatted intermediate builders, and the previous room-edge capture. Run `python artwork/concepts/coastal-home/2026-12-30-shelf-plaster/replay.py WIDE EDGE OUTPUT` from the checkout root. The output must be a new external directory. Use Node, Playwright Chromium, NumPy and the same Windows GPU backend. Each stage writes its own `lime.json` next to its output. The replay tests intermediate sample coverage, repeated draws, measured colors and the direction control.
