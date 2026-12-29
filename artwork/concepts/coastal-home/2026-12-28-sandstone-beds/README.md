# Where the cliff enters the gym

December 28, 2026 · `codex/local-1228-architecture`, based on `ef6c869a9`

The cut through the cliff looked like a pale sheet inside the gym. Outside, some dark lines appeared almost on top of one another, with little sense of stone in between.

![Left to right, the old and revised stone. A gull’s shadow crosses pale sandstone, shade falls on the garden wall and the gym’s arch meets a darker corner.](beds.png)

Left is the earlier surface. Right is the same view with the new [sandstone finish](../../../../assets/js/home-scene/realism.mjs). These are crops at the captured scale. The first two rows show afternoon light, the last row early morning.

## What changed

The old spacing adjustment sometimes ran backwards. A 16 m sample of that calculation, in isolation, crossed two layer boundaries a second time. The two waves that vary the spacing now have a combined maximum slope of 0.9025, so each layer keeps its place.

The colour of a bed and its response to light now follow the same mineral stain. The pale parts stand a little proud of the darker ones in the shading. The effect falls away where a pixel covers too much of the surface. The shape of the cliff, the floor and the planting stay in place.

## Check from the water

At 1200 × 810 in Chromium on a GeForce RTX 3080 Ti, the morning gym corner kept almost the same average brightness, 66.26 to 66.30 on a 0–255 scale. The standard deviation within that patch rose from 2.66 to 4.23 on the same scale. From the camera 120 m out, the mean absolute difference over the whole frame was 0.02 in the morning and 0.04 in afternoon light.

The view back toward the house also exposed a gray rectangle under the pool. Rays through the [delivered models](../../../../assets/models/home/) landed on the basin shell and the front box girder. The [overhang](../../../../bin/coastal_cliff_finish.py) is intentional. A separate study could test how the existing concrete joints read across the exposed end of the pool.

The original frames, camera poses, pixel comparisons, spacing check and ray trace stay on the PC under `C:/dev/site-takeover-worktrees/tools/out/2026-12-28-sandstone-beds/`.
