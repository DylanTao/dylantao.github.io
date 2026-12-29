# One shadow under the cliff

December 28, 2026 · Little La Jolla

From the beach, the water under the house looked like a piece of dark blue card laid on the sand. From above I could see the shape of the cliff in it.

![Left, a dark blue wedge cuts across the water. Right, the sand remains visible as it slopes into the shallows. Three matched views from the beach, above the house and beside the seals.](shore.webp)

Sunlight bends on its way to the bottom. The sand already took its shade from the point where that ray entered the sea. The surface shader then shaded the whole return a second time at the wave. I separated the [light from the bottom](../../../../assets/js/home-scene/sea-optics.mjs) from the light scattered in the water. Each keeps its own shadow.

## The last few centimetres

That left a narrow seam where the beach comes out of the water. I compared the earlier view, the single shadow, and blends over 19 and 52 cm of depth, left to right.

![Four versions of the shallows seen from the same four places. On the far right the sand colour reaches too far into the sea.](trials.webp)

At 52 cm I lost the blue channel beside the seals. I kept the blend over sand within 16 cm of depth and let the wet sand supply at most 80% of the returning colour. The [wave](../../../../assets/js/home-scene/environment.mjs) still catches the sky and carries foam. The change reuses the light and bottom samples already in the draw.

## What moved

For each of 288 columns crossing the seam, I took the largest change in display luma from one row to the next. The median fell from 64.1 to 24.2 with a single shadow and to 3.8 with the final film, on a scale of 0 to 255. The shaded water away from the seam went from 24.8 to 59.5. The sunlit water stayed at 141.1. The [fixed patches](shore.csv) on dry sand, a rock and the seals also stayed unchanged.

These are 1440 × 1000 Chromium images at a fixed noon on October 16, with reduced motion. I revisited seven positions at widths of 1440, 1280, 768 and 390 on the PC. A [WebGL check](../../../../test/coastal-transport-rendering.test.mjs) varies the two shadows independently, compares 48 colour readings with the reference model and probes the blend at four depths over sand, mixed ground, rock and open water. The captures and measurement script are in the PC archive for `2026-12-28-reef-thermal`.

[The walk back over dry sand](../2026-12-28-beach-sand/README.md) has its own study.
