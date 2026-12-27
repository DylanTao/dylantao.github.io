# The shadow behind the hearth

## How far should the brush go?

The winter light draws a line down the wall between the blue hearth and the dining table. In Brushwork the line wandered as far as the width of a shelf. Sirui had asked us to look again at “the light, shadow”. Was it the sun or the paint?

![The original lounge with a ragged boundary between the gold and shaded sides of the back wall](before.webp)

![The same brush marks, interrupted where the wall falls into shade](wall.webp)

![Whole home in the same winter afternoon, with the hearth under the mezzanine](overview.webp)

![At 8:30 pm, the strip light and table lamps still cast separate pools of light](night.webp)

![The public Cave study on a 390 pixel wide screen](phone.webp)

## Where the edge went

The room sits under a roof. The direct sun mask assigned the same value to both halves of the wall, but the rendered light already showed a clear division. A wide mark could pick up gold at its centre and drag it through the shadow. Shortening the marks helped in one view and left bright flecks on the kitchen cabinet in another.

We kept the reach of each mark. For a stroke on an ordinary room surface, compare the brightness under each pixel with the light near the centre of that stroke. As they diverge, let the coat underneath show through. The fill and the lighting stay as they were. Leaves have a separate shader without this extra reading.

## Reading the pictures

December 10 at 2:15 pm, 1024 × 650, high quality on an RTX 3080 Ti. In the saved lounge frame, use the rectangle from (491, 70) up to but excluding (610, 180). Decode sRGB to linear luminance and find the mean of the left and right 22 columns separately. Count the pixels brighter than halfway between those two means on each row. That count estimates the width of the lit patch even where the edge doubles back.

Compare those 110 widths with the same rows in Photoreal. The reference is a second rendering of the same room. It says nothing about the accuracy of sunlight in a real building. The following three frames share one set of strokes and the same camera.

| Paint              | Median absolute difference | 90th percentile |
| ------------------ | -------------------------: | --------------: |
| Original           |                      10 px |         18.2 px |
| Gentler change (E) |                       2 px |            4 px |
| Kept (F)           |                       1 px |          2.1 px |

## Three reviews

- The visual review preferred the shorter strokes to the original but spotted gold flecks on the cabinet. F reduced the flecks and kept the book spines legible. It costs some texture on the hearth. A turn through 0.08 radians in ten steps moved the shadow in one direction. The ten return frames matched their outward partners. This check used still steps and says little about continuous frame pacing.
- The visitor review followed the blue hearth from Whole home into the lounge. The public phone layout kept the scene focused after each tap through Whole home, Living floor, Cave study and back. The same trip in the developer preview exposed a lingering “Opening Whole home” caption. The preview now retires a loading message when the request finishes or another choice replaces it.
- The rendering review asked for the reversed timing order and a separate path for leaves. After warming both options, alternate F, E, original, original, E, F. The table gives GPU milliseconds for the print pass alone, with 32 samples per column per room, taken between captures.

| Room       | Original median | F median | Original p95 | F p95 |
| ---------- | --------------: | -------: | -----------: | ----: |
| Lounge     |            5.58 |     5.72 |         9.35 |  9.34 |
| Whole home |            6.88 |     6.90 |        12.27 | 12.13 |
| Study      |            5.59 |     5.25 |         8.67 |  8.50 |

The results do not establish a speed change. Check integrated graphics, where overlapping marks may make the extra texture read more expensive.

## Record

Local `main` starting at `2c8d0a75e`. The originals, alternatives and measurement scripts stay in `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-window-shadow/`. In `fixedE`, suffix 0 is the original, 1 is E and 2 is F. The script `wall.py` reads the reference from `before`. The production shader excludes flora. The paired test swapped only the ordinary stroke material.
