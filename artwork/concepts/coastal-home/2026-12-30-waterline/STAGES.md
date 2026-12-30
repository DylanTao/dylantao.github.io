# What changed at the waterline

The first Pacific replay drew water last. With a less-or-equal depth test that gives the water a tie against the bluff sandstone. WebGL had drawn the first five surfaces, then the Pacific, then the last six surfaces. Restoring that order cleared every ownership discrepancy at 720p. At 1080p it left one different owner in the opening view, repeated at the end.

The projection of the displaced grid puts triangle 21982, 21983, 21822 over the remaining sample in both runs. Vertex 21822 was the only corner with a different clip depth. Its offset along local z differed by about 20 nanometres before addition to its position and by about 1.9 micrometres afterward. The latter is one representable step at that coordinate. Both projections therefore need the same incoming wave arithmetic to interpret depth ties reliably. The screen-space check locates the triangle at the pixel centre. It does not implement either rasterizer's subpixel rounding.

## How the diagnosis works

[The probe](probe.cjs) uses the same local grid, surf textures, analytic wave coefficients and first orbit command. It collects WebGL transform feedback and two floating-point WebGPU outputs at a time. It tests exact repeat within each path. A short WebGL control records just the clip position. The staged shader must return that same position. Other controls verify that duplicate view outputs and the tenth intermediate displacement sum agree with the ordinary staged results.

[The CPU check](stage.py) calculates the heading and phase for every vertex and all ten waves directly from the original grid and spectrum. It approximates single-precision multiply-add with a binary64 intermediate and explicit binary32 rounding. Both models round the first product in the spatial dot product, then combine the second product and sum in one step. The models differ in the heading rotation and the subtraction of elapsed phase. The fused model agrees with all 259,210 measured WebGL headings and phases. The separately rounded model agrees with all 259,210 original WGSL headings and phases. The two predictions differ for 77,763 headings and 82,151 phases.

Using [explicit multiply-add](phase.cjs) in WGSL makes both sets of measured inputs agree with the fused model. It reduces unequal clip positions from 1,132 to 64 across 25,921 vertices and matches all three corners of the affected triangle. The profile of the remaining differences changes. The first wave displacement matches everywhere. After the second addition, 16,581 sums differ. An additional [accumulation check](sum.cjs) isolates that operation.

| Vertices differing from WebGL | Original | Fused heading and phase | Also fused accumulation |
| ----------------------------- | -------: | ----------------------: | ----------------------: |
| Spectrum displacement         |   23,950 |                  18,678 |                       2 |
| Surf weight                   |      698 |                     698 |                     698 |
| Clip position                 |    1,132 |                      64 |                      10 |

All three captures agree byte for byte on the WebGL stage outputs. Fused accumulation matches the first five sums at every vertex. At the sixth sum two vertices diverge. Of the ten residual clip differences, nine coincide with a difference in the shore weight. The texture values themselves match everywhere.

These tests characterize this adapter and shader compilation. Different devices can round differently. The complete ownership and depth replay remains the acceptance test. No diagnostic output enters the renderer.

## Reproduce

Run from the site root using Node 24 with Playwright Chromium and Python with NumPy. Use a fresh output folder for each browser run. Set `$study` to the folder holding the source, `$native` to the 1080p captured scene and `$ordered` to its first replay using the correct draw order with the original arithmetic. Keep that same `$ordered` for all three runs to compare vertices at the same original site.

```powershell
node "$study/probe.cjs" $native "$out/stage"
node "$study/probe.cjs" $native "$out/stage-phase" --phase
node "$study/probe.cjs" $native "$out/stage-sum" --phase --sum
foreach ($name in "stage","stage-phase","stage-sum") {
  python "$study/stage.py" $native $ordered "$out/$name" | Set-Content -Encoding ASCII "$out/$name.json"
}
```

In each result, `waves[].parameterDiffs` counts changed x and z heading components, weighted amplitudes and phases in that order. The vector order for `baselineSites[].impact[].stageDiffs` is wave offset and weight, surf atlas sample, displaced position, view position and clip position. Each difference is WebGPU minus WebGL. The listed hashes identify the raw arrays retained outside the archive.
