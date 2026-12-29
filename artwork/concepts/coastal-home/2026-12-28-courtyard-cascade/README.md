# Water over flamed basalt

December 28, 2026 · M3 · Workout garden

From the mat the cascade still looked like striped glass. At arm’s length the lower edge stopped 3 mm above the basin. The ripples were centered 34 mm to one side of the sheet.

![The gym courtyard at seven in the morning, original on the left and revised on the right](terrace.webp)

The water now narrows from 646 mm at the lip to 600 mm at the foot. The bottom row moves 4 mm down into the water. The bronze outlet and basin stay fixed. The folds and the band of bubbles follow the same clock. The flow is prescribed, with an approximate trajectory and screen-space refraction.

![The side view shows the new translucent edge and small bubbles around the foot of the sheet](lip.webp)

## Why the stones changed twice

Projecting one coarse grain across the whole bed stretched it into stripes on the steep sides of the stones. The second pass projects a finer grain along the dominant axis of each face. The stones and cut blocks share a single 256 × 256 texture. Only the stones need separate vertices at the seams. The bench keeps its original finish.

![Stretched grain in the first trial on the left and the corrected projection on the right](grain.webp)

![The final cascade seen from the front and the side in the early afternoon](sun.webp)

In direct sun the overlap of the foreground rock and the pool still looked sharp. This pass retained the original shapes. The [follow-up from above](../2026-12-28-river-stones/README.md) found four rocks crossing the rim and corrected their placement.

## Checks

- Matched six fixed views at 07:00 Pacific with reduced motion. The control used `92cf65f51`. The candidate replaced just the two garden modules in the same localhost build. Checked motion separately at 13:00.
- Inspected the cascade with controls visible at 1440 × 1000, 1280 × 800, 768 × 1024 and 390 × 1000. Dragging and zooming changed the view at phone width. No console or shader errors appeared.
- Chromium on an RTX 3080 Ti, D3D11, standard quality, 1200 × 810. After 32 warm-up redraws, 120 frame intervals had a median of 16 ms in both runs. The 95th percentile was 22 ms before and 20 ms after. Different background avatars loaded, so this is only a local check for a large slowdown. The front view reported 1,166 draws before and 1,168 after.
- `node --test test/arrival-rill.test.mjs test/workout-garden.test.mjs` checks the delivered lip and basin bounds, shared water program, terrain surfaces, texture lifetime and every stone facet. The original triangle vertices and normals are preserved.

Capture scripts, raw images, intermediate shaders and timing samples are in the worker’s local `.jekyll-cache/visual-qa/2026-12-28-court/` folder.
