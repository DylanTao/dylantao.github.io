# Two subpixel edges

The [CPU trace](trace.py) projects the saved geometry against the largest depth disagreement in each affected frame. It clips each candidate to the oblique water plane, measures the signed distance to the closest edge and repeats on a simulated 1/256-pixel grid. Positive values put the center inside the polygon. The last column counts strict interior samples on a regular 2 × 2 grid in this pixel for that polygon alone.

| View     | Draw | Triangle | Distance in pixels | After snapping | Interior samples |
| -------- | ---: | -------: | -----------------: | -------------: | ---------------: |
| Approach |  825 |       64 |           0.001350 |      −0.000635 |                0 |
| Approach |  825 |       57 |           0.001350 |      −0.000635 |                0 |
| Approach |  838 |        8 |           0.280086 |       0.279352 |                4 |
| Crossing |  938 |     1657 |           0.000567 |              0 |                0 |

**Approach.** At (115, 85) the two foreground triangles share a silhouette edge. One endpoint is about a millionth of a pixel from the nearest rounding threshold. Moving that edge across the center exposes the farther face of draw 838. The foreground depth is about 0.42448 and the farther face is about 0.43301. WebGL2 reproduced the foreground when applying the two transforms separately. Combining them beforehand yielded the farther face, as did both WebGPU variants. Small changes in the vertex projection can change coverage here.

**Crossing.** At (307, 168) the [clipped edge](../2026-12-29-mirror-wind/edge.cjs) lands exactly on the sample after snapping. The archived WebGL2 passes see sky. Both WebGPU passes see the near plane. Transform order alone did not resolve this case.

The measurements are consistent with a rasterization or clipping difference. They cannot identify the actual precision or tie rule in the driver. No adjusted samples belong in the running scene. For a follow-up, draw color and depth together so a ray cannot pick up one surface’s light at a different surface’s depth. Compare against a higher-resolution reference with a small camera movement. The 2 × 2 probe suggests that a denser grid may reduce the sensitivity of these edges. It does not prove an improvement across the rest of the reflection. Measure the added cost first.

Run `python "$study/trace.py"` with `CAPTURES` and `WINDS` from [the water comparison](README.md). The CPU probe visits the first camera on each path, which has no swaying plants. It leaves the original packets intact.
