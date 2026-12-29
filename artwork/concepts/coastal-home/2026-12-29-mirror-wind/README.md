# The breeze in the mirror

A palm frond is often narrower than a pixel in the reflection. Which way the wind bends it changes whether the water sees a leaf or the sky.

This controlled test uses the five saved 384 × 384 views from the [geometry comparison](../2026-12-29-mirror-geometry/README.md). I compared each pass with the original scene depth first, then with the other API. The replay keeps the original draw order and oblique clip plane. It measures coverage and depth. It does not render lighting or time the scene.

## What changed

WebGL2 missed 212 silhouette pixels in the earlier replay. Of those, [the CPU check](attribution.cjs) traced 186 to palm fronds, 23 to Torrey pine needles, two to wild oats and one to sage. Restoring the wind fixed those 212 pixels in both APIs and introduced no new silhouette errors. Changing the order of matrix multiplication on its own left the silhouettes unchanged.

| Pass            | WebGL2 silhouette errors | WebGPU silhouette errors | WebGL2 depth errors | WebGPU depth errors |
| --------------- | -----------------------: | -----------------------: | ------------------: | ------------------: |
| Control         |                      212 |                      213 |                 857 |               1,177 |
| Wind            |                        0 |                        1 |                 313 |                 636 |
| Split transform |                      212 |                      213 |                 624 |               1,117 |
| Both            |                        0 |                        1 |                  79 |                 576 |

Each row counts the same 737,280 pixels across five views against the original house. Each API drew 7,646,380 triangles per row. Reversing the view order gave identical depth buffers for all 40 comparisons on this RTX 3080 Ti. The controls also reproduced all ten earlier replay buffers exactly.

The remaining WebGPU pixel sits in the first crossing frame, which contains no swaying vegetation. At (307, 168) from the lower left, the scene records sky at depth 1. WebGPU records a surface at the near plane, depth 0.00000000098. The [clipping check](edge.cjs) places the clipped edge 0.00057 pixels from the sample center. Rounding to a 1/256 pixel grid puts it exactly on that center. This is consistent with a precision difference. The actual driver rounding is unknown. Although the combined pass has fewer depth errors overall, the largest local error in WebGL2 on approach frame two is higher than with wind alone (0.000222 versus 0.000038).

## Reconstructing the plants

The captures contain vertex positions and matrices. They lack the wind inputs. [The loader](inputs.cjs) decodes the delivered flora.glb and matches each array by a SHA-256 hash of its uncompressed positions. It reads the first UV component and the species of each material. All 27 swaying meshes in the three planted views match. The two other views have none. The pass checks the model transform of each plant against the inverse camera matrix before treating positions as world coordinates.

The visit was at 4:15 pm with reduced motion. The wave clock advances separately. I reconstructed the breeze at 975 minutes and zero elapsed seconds from the site’s wind model. The WebGL2 vertex shader uses the site’s own `floraSwayWorld`. The [WebGPU implementation](sway.wgsl) uses the same gusts, delay, rock, veer, flutter and vertical shortening. Both scale displacement by the square of the first UV component. This tests a frozen wind field at several camera positions. Other times and moving leaves need their own comparison.

[The CPU check](attribution.cjs) visits only the places where the WebGL2 replay and live scene disagree about coverage. It projects the source triangles with and without the plant model, snapping vertices to 1/256 of a pixel, and tests the pixel centers. The [counts by species](attribution.csv) cover both the surplus leaves and the gaps.

## Repeat

Run from the site root at `b8775edd3` with this study folder available. Point `CAPTURES` to the local archive containing the two sets of original draw packets and baseline readbacks. Use a fresh output folder. Chromium receives only saved local inputs. The `NVIDIA_LUID` variable is optional and specific to the current Windows boot. Both APIs check for NVIDIA hardware.

```powershell
$study = "artwork/concepts/coastal-home/2026-12-29-mirror-wind"
$env:SITE_ROOT = (Get-Location).Path
$env:NODE_PATH = Join-Path $env:SITE_ROOT "node_modules"
$env:CAPTURES = "C:/dev/site-takeover-worktrees/tools/out/2026-12-29-mirror-geometry"
$env:OUT = Join-Path $env:TEMP ("mirror-breeze-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $env:OUT
node "$study/attribution.cjs"
if ($LASTEXITCODE) { throw "Attribution failed" }
foreach ($order in "forward", "reverse") {
  $apis = if ($order -eq "forward") { "gl", "gpu" } else { "gpu", "gl" }
  foreach ($mode in "control", "wind", "split", "both") {
    foreach ($api in $apis) {
      node "$study/wind.cjs" $api $mode $order
      if ($LASTEXITCODE) { throw "Replay failed" }
    }
  }
}
node "$study/compare.cjs"
node "$study/edge.cjs"
```

The four modes in [the table](comparison.csv) isolate the moving leaves and the order of matrix multiplication. The control uses stationary meshes and one precombined transform. Wind applies just the displacement. Split applies the model-view and projection matrices separately, as the original vertex shader does, holding the instances within the model-view transform. The last pass combines the two changes. Each mode runs once in each camera order in a fresh browser. Every comparison uses the original thresholds of 0.99998 for coverage and 0.00001 for absolute depth difference. The script checks both control images against the earlier raw replays, requires identical buffers on the return pass and reports any new silhouette error separately from the old ones it resolves.
