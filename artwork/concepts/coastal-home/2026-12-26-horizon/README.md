# Where the dust ends

December 26, 2026 · W6 · Windows PC

At 3:42 pm the view through the upstairs arch looked as though a mesh covered the water. In the two pairs below the first view uses the old light calculation and the second uses the new one. Look along the bright line where the ocean meets the sky, then at the spaces between the curtains.

![From the walk behind the arch, the diagonal mesh vanishes while reflections and shadows remain](arch.png)

![Closer to the glass, the sky and water clear and the horizontal glints remain](horizon.png)

## The first eight metres

The [first trials](../2026-12-26-compiler/README.md#the-pattern-over-the-sea) traced the pattern to the light in the air. There was no marine fog in this view. A ray reaching the sky still sampled indoor dust over the same 285 metres it used for the coast. Near the glass a single sample could stand for several metres on both sides of the window. Moving that sample across the glass changed the whole segment from clear to dusty.

A controlled WebGL test sent 256 identical rays through 8.16 metres of indoor air. The old shader returned sunlight contributions from 65 to 107 on a scale of 255. The expected value rounds to 63. The new shader gives a single value within one level of that prediction. The test also covers a nearer wall, a ray parallel to the house, a view through both faces, a half-lit path and full shadow.

Clipping the old segments to the room left a pattern near shadows. The new calculation finds the exact length inside the house up to the first visible surface. It divides just that length into equal segments, tests the shadow at each midpoint and integrates the transmitted light through each segment. For a ray that ends indoors the outdoor calculation can stop immediately. The ocean, glass, curtains, exposure and shadow map stay the same.

## What changed in the pictures

The camera and canvas matched in two close views and nine directions on foot. In a 1280 × 730 close view, the following measurements use the sky from (540, 220) to (1010, 263) and the water from (540, 328) to (1010, 372), excluding the upper bounds. Each pixel is compared with the average of its neighbours four pixels either side. The last two columns give the 90th percentile absolute difference in displayed luma, out of 255. Waves and glints also count.

| Crop  | Mean, before → after | Horizontal  | Vertical    |
| ----- | -------------------- | ----------- | ----------- |
| Sky   | 207.38 → 206.99      | 1.82 → 0.50 | 1.93 → 0.46 |
| Water | 120.72 → 119.70      | 6.35 → 0.57 | 8.03 → 3.96 |

Doubling the 18 indoor samples to 36 brought the horizontal figure for water to 0.50 and the vertical one to 3.93. Keep 18 at standard quality. A second experiment skipped individual outdoor samples inside the house. Two half-float values in the fog changed by one step. Keeping the original exterior calculation matched all three exterior channels in every pixel of the four tests below.

## Cost of the light calculation

These are median GPU milliseconds for a 427 × 244 half-float lighting pass on an RTX 3080 Ti in Chromium with ANGLE D3D11. Each of 12 rounds timed 24 draws of each shader with alternating order. The synthetic views use a fixed depth and shadow map. Whole-frame time and the cost on a phone remain separate questions.

| View                       | Before |  After |
| -------------------------- | -----: | -----: |
| Indoors facing the sky     | 0.0126 | 0.0171 |
| Wall four metres away      | 0.0125 | 0.0060 |
| Looking through both faces | 0.0121 | 0.0168 |
| Marine fog outdoors        | 0.0404 | 0.0403 |

## Repeat

Use the Docker preview at port 8080 from the repository root. Both scripts compare the shader from `516e79278` with the current one. The view comparison uses the served build and pins the arrival animal and time for both visits.

```powershell
$env:VISUAL_BASE_URL = "http://127.0.0.1:8080"
$env:COASTAL_BASE_URL = $env:VISUAL_BASE_URL
node --test --test-name-pattern="indoor dust stops" test/coastal-transport-rendering.test.mjs
node artwork/concepts/coastal-home/2026-12-26-horizon/views.cjs
node artwork/concepts/coastal-home/2026-12-26-horizon/volume.cjs
```

The two scripts write to `.jekyll-cache/visual-qa/horizon/`. The original trials, measurements, screenshots and crop scripts are kept with the Windows working files in `C:/dev/site-takeover-worktrees/tools/out/2026-12-26-horizon/`. The daylight reaching interior walls and desks still needs a separate comparison.
