# Drawing the cliffs

December 28, 2026 · E1 · Realistic at 2560 × 1440

From offshore I can see the beds in the sandstone. The grass belongs up on the bluff. The barnacles grow in a narrow band at the waterline. The old shader worked out how each would look across the entire cliff, even where it multiplied the answer by zero.

The [sandstone shader](../../../../assets/js/home-scene/realism.mjs) now skips that work when the last contribution to colour **and** relief has faded away. The fine bedding still uses the neighbouring pixels to measure the width of a line. The rock, plants, light, glass and water keep their original geometry and sampling.

## Moving past the house

![The median frame took less time offshore and near shore. The curves nearly touch in the cove.](frames.png)

| View       | Median before → after | 95th percentile before → after | Faster pairs |
| ---------- | --------------------- | ------------------------------ | ------------ |
| Offshore   | 44.40 → 43.11 ms      | 51.67 → 51.93 ms               | 164 of 256   |
| Cove       | 42.20 → 42.10 ms      | 53.30 → 49.91 ms               | 144 of 256   |
| Near shore | 42.45 → 41.11 ms      | 48.25 → 49.78 ms               | 177 of 256   |

The saving was about 3% at the offshore and near-shore medians. The cove's median barely moved. The slow end still matters for steering. The 95th percentile went up by 1.52 ms near shore and by 0.25 ms offshore. Keep checking long frames on slower hardware under W2.

[Every pair, including the slowest frames](frames.csv) · [All pairs and pairs with matching draw counts](timing.csv)

## How I checked

I used the same [three starting views as the sea mirror study](../../looks/2026-12-28-mirror-floor/README.md). In Chromium on the RTX 3080 Ti, the camera swung through 0.23 radians to either side. Each pair used the same eye position. The scene clock stayed at noon on December 10. The animals and water could still move. I used the full 2560 × 1440 canvas, high quality and the original two samples for colour and four for refraction. The numbers measure the entire frame on the GPU. Browser input, display and battery life need separate checks.

I alternated which draw came first and reversed the route. In two runs the old shader was the default, in two the new shader was. Each run at each stop had eight warmup pairs and 64 measured pairs. The offshore median fell with either shader loaded first. Restricting the comparison to the 253 offshore pairs with equal draw counts gives 44.39 → 43.12 ms.

At [31 frozen views](pixels.csv) I drew the same frame again, tried the new shader, switched back and finally removed the sandstone as a control. Removing the rock changed over a million depth pixels in every view. With the new shader all 114,278,400 depth values matched. The half-float colour buffers differed at 202 pixels, with a maximum channel difference of 0.0002442. Restoring the original changed 204 with the same peak. No view had a difference greater than 1/255.

## What I left out

The main camera sees too few objects entirely hidden behind any one stone panel to justify another scan. Copying the colour pass for the glass would lose samples and the backs of fourteen surfaces. I also tried grouping the cliff calculations by slope. That version changed 4,961 pixels and the median rose in two views. I kept the individual tests.

The PC archive `2026-12-28-hidden-coast` under `site-takeover-worktrees/tools/out` holds the original frames, timing queries, material probes, rejected trials and scripts. The baseline was `6d4040e8f`. The four timing runs were `motion-a`, `motion-b`, `motC` and `motD`. The colour and depth comparison was `steady`.
