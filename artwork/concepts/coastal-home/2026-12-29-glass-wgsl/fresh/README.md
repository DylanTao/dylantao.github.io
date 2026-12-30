# Fresh views of both tide pools

The live site loaded its ordinary coast initializer in two fresh browser contexts at 1024 × 640. Each view uses the visitor camera with the main render pipeline. The lab holds wave time at five seconds and disables temporal accumulation. The served scene modules were unchanged.

![Original screen pixels in the larger and smaller pools under afternoon light above and midday light below](pools.png)

These are [exact-size crops](proof.cjs) from the first screen captures. The larger pool is on the left. The top row is December 25 at 4:15 pm Pacific and the bottom row is April 2 at 12:53 pm Pacific. Both dates are in 2026.

| Light         | Larger pool | Smaller pool | Repeat above two codes |
| ------------- | ----------: | -----------: | ---------------------: |
| Low afternoon |      40,915 |        6,368 |                      0 |
| Midday        |      41,138 |        6,424 |                      0 |

Counts are screen pixels changing by more than two codes in any RGB channel when hiding the two glass planes after the first capture. They include any indirect screen effect of the visibility switch. The [run log](live.json) records the returned heights of all 128 foot vertices, glass visibility, sun, module versions, response hashes and repeat checks. Both runs received the cap repair and glass mesh with 124 triangles. Neither reported a browser error.

## What needs another pass

No open holes or split outer walls are visible. A thin pale strip remains inside the larger rim. Both views show straight intrusions where broad sand triangles meet the water. The smaller pool still sits beneath existing boulders. The stone profile has noticeable facets by the right edge of the larger pool.

The water looks like a flat painted surface. At noon, the [interior of the larger pool](interior.json) spans just **one code per channel** between the 10th and 90th percentiles. This check uses pixels at least three pixels inside the visibility difference mask. The contrasting bands in the smaller pool at noon line up with the rock shadow. A better water material and a fitted sand boundary are still open.

The [wall check](walls.mjs) found that each of 506 edges touching the adjusted outer feet has exactly two incident faces. On all 256 adjoining faces the geometric normal and the original smooth normal at the triangle center point into the same hemisphere. The slopes turned about 24° as the base descended. The median angle between the wall and its smooth normal changed from 26.75° to 26.48° on the smaller pool and from 21.74° to 25.56° on the larger. This check covers the adjusted feet and adjoining walls only.

## Repeat from the site root

Start with the existing site at `http://127.0.0.1:8080/` and a new external output directory named by `OUT`. The [browser script](live.cjs) captures the full views plus visibility controls. The proof script writes the cropped grid and interior measurements beside the full frames.

```powershell
$env:STUDY=(Resolve-Path artwork/concepts/coastal-home/2026-12-29-glass-wgsl/fresh).Path
$env:NODE_PATH=(Resolve-Path node_modules).Path
node "$env:STUDY/live.cjs" "$env:OUT"
node "$env:STUDY/proof.cjs" "$env:OUT"
node "$env:STUDY/walls.mjs"
```
