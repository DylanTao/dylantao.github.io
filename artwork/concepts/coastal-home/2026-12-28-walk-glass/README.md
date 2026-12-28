# What can the walker see through the glass?

## The question · December 28

Sirui asked for better lighting and speed with the detail intact. The extra pass that draws the world behind glass and water cost [about 19 ms offshore](../../looks/2026-12-27-plates/README.md#looking-through-glass). Would it matter as much on foot?

## Ten eyes, one hour

![GPU time, draws and depth coverage from the gate to the tea garden](walk.webp)

| Halfway down the entrance                   | At the baths                                       | Tea garden                                  |
| ------------------------------------------- | -------------------------------------------------- | ------------------------------------------- |
| ![Water runs beside the stair](flight.webp) | ![The surface in front of the visitor](baths.webp) | ![The tested angle in the garden](tea.webp) |

[Measurements and surfaces](walk.csv) · Realistic, standard quality, 2:45 pm, Chromium, RTX 3080 Ti. The lab caption belongs to the clock. The walker’s position set the camera.

## What to keep

The slowest pass was on the entrance stair. The rill and spill were the only two surfaces that passed the depth test, yet they changed 39,555 pixels together in one frozen frame. At the baths a single surface changed 234,986. Keep the water. At the tea garden this angle cost 14.17 ms and changed no pixels. At the dining table the depth test found no coverage either, but the colour comparisons varied. A visitor can turn in place. The room name alone cannot justify dropping a pass.

GPU queries timed 28 frames per eye after eight warmups at a fixed 2560 × 1440. The four-sample refraction target includes drawing the opaque scene, resolving it and building mipmaps. The numbers are elapsed time for that pass. They do not predict a frame rate gain.

A separate run queried which surfaces passed depth in the two-sample colour pass, counting the two sides of a mesh together. Later draws can cover those samples. Three comparisons per stop redrew the same view, removed the whole transmission list and restored it, reading the scene colour before postprocessing. The CSV gives a pixel count only when both controls matched exactly on every repetition and all differences agreed. Empty cells mean inconclusive. The earlier automatic-resolution run and the first readback that did not rebind the multisampled target are excluded.

## Reproduction

Local main after the gallery fix `3ed1a678a`. The `pinned` timings and `repeat` controls, camera list, raw frames and earlier trials are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-28-walk-glass/`. This measurement changes no production shader or quality setting.
