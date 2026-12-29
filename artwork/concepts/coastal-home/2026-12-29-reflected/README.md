# The light under the cliff

December 29, 2026 · [Y21](../../../../docs/todo.md#the-3d-quality-plan-3d-a-to-3d-m) · [Earlier water study](../2026-12-29-wave-port/README.md)

Does changing the renderer help when the house shows up in the water? I kept WebGL2. WebGPU took longer on both camera paths in this comparison, and rounding the vertices changed more of the image than I expected.

![Two views from the full site. The camera approaches the cliff, then crosses the bay toward the left.](eyes.webp)

## What reaches the water

I saved the linear color and depth of the live mirror on 25 frames, with the projection before clipping and the inverse after clipping. The second matrix tells us how far a reflected ray travels before hitting the rock or the house. Using the same two matrices on both devices keeps the shape of the reflected building in register as the camera moves.

![The same waves with the diagnostic sky above and the captured reflection below.](sky.webp)

Both runs displaced the site's 51,200 triangles and evaluated the wind, ten swells, twelve ripples and the seven samples along the reflected streak. The GLSL uses the filter in [reflection.mjs](../../../../assets/js/home-scene/reflection.mjs). The [WGSL](mirror.wgsl) reads the same half-float colors and the original depth bits. The comparison keeps a clear 14 m water column, zero swash and a common display transform. I reserved the second path until after reviewing the first eight views.

![WebGL on the left and WebGPU on the right. The first pair looks toward the cliff and the second looks across the bay. Each strip shows the same crop of the test pass.](mirrors.webp)

## Cost on the RTX 3080 Ti

Median milliseconds per draw in batches of eight at 1280 × 720. Each order ran in a fresh Chromium process. Each batch ended with a one-pixel readback. This includes submission and synchronization. The first draw also includes device setup, shader preparation and uploading the mirrors. Capturing the mirror, drawing the buildings and compositing the complete scene are separate costs.

| Path               | First API | WebGL2 | WebGPU | First draw, WebGL2 | First draw, WebGPU |
| ------------------ | --------- | -----: | -----: | -----------------: | -----------------: |
| Approach, 8 views  | WebGL2    |  0.113 |  0.475 |              176.2 |              218.1 |
| Approach           | WebGPU    |  0.125 |  0.488 |              117.0 |              270.5 |
| Crossing, 17 views | WebGL2    |  0.119 |  0.475 |              167.0 |              252.6 |
| Crossing           | WebGPU    |  0.113 |  0.456 |              122.3 |              254.4 |

Each 384 × 384 mirror pair has 1,769,472 bytes of color and depth. The test preloads all frames, 13.5 or 28.69 MiB per backend, plus 618,252 bytes of geometry. These are buffer contents. Driver overhead, residency and a complete moving WebGPU scene remain unmeasured.

## Thirteen pixels

On the third view the two renderers disagreed about coverage at x 1022–1034 on row 380. The row above was clear and the row below was water. Both execution orders exceeded the limit of ten mismatched pixels in a frame. Changing to camera-relative coordinates and asking the compilers for invariant positions each left the same thirteen pixels. All seventeen views on the crossing agreed on coverage.

Rounding displaced vertices to a millimeter brought both devices into agreement on coverage on both paths. It also changed the water itself. In six matched WebGL2 frames, comparing rounded vertices against the original, 16,847 to 25,501 shared water pixels per frame changed by more than two levels in at least one 8-bit channel. I kept full precision. The next comparison needs to include the depth of the land in front of the sea and the cost of drawing the house into the mirror.

[Timings and memory](summary.csv) · [Per-frame differences](frames.csv)

## Behind the shore

Do those thirteen pixels reach the eye? I went back to the third view at the same time and checked that the camera matrix matched exactly. At 1280 × 720 they sit in one row, at y = 380 and x = 1022 through 1034.

I drew the scene twice, first without the ocean and then with it. Both depth images put the shore between 30.19 and 30.90 m along the viewing axis. A second WebGPU pass wrote the waves’ depth in millimeters at the same pixels. The far edge of the water is more than 216 m behind the shore at every one. [The thirteen measurements](coverage.csv) explain why that particular difference disappears in the complete view.

The original result still stands for the isolated pass. We still need to time the house and its mirror in WebGPU. The local scripts `land.cjs`, `depth.cjs` and `compare-depth.cjs` and both readbacks are with the raw frames below.

## Repeat

Use the site at 127.0.0.1 on port 8080 from local `bac44d522`. The archive uses the earlier water study from this checkout. Choose two new capture folders. Run each pair even if the coverage check fails. The program writes the measurements before checking the limit. A new version of Chromium or of the compiled controller can change the results.

```powershell
$study = "artwork/concepts/coastal-home/2026-12-29-reflected"
$base = ".jekyll-cache/visual-qa/mirror-repeat"
foreach ($crossing in $false,$true) {
  $env:OUT = if ($crossing) { "$base/second" } else { $base }
  if ($crossing) { node "$study/frames.cjs" --check } else { node "$study/frames.cjs" }
  if ($LASTEXITCODE) { throw "Capture failed" }
  node "$study/study.cjs" gl-native
  node "$study/study.cjs" gpu-mm --mm
  node "$study/study.cjs" gpu-native
  node "$study/study.cjs" gl-mm --mm
}
$env:OUT = $base
node "$study/records.cjs"
```

The local frames, per-order logs and earlier precision trials are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-reflected/`.
