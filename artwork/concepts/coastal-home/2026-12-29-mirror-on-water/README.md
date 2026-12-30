# How far does one depth sample travel?

December 29, 2026. A tiny disagreement about the edge of the cliff can move a reflection across several pixels in the water. I tested the [five mirror cameras](../2026-12-29-mirror-geometry/README.md) and the [moving Pacific](../2026-12-29-reflected/README.md) in a single rendering sequence on an RTX 3080 Ti.

Each frame redraws the 384 × 384 depth field from 1.28 to 1.71 million reflected triangles. The 51,200 wave triangles immediately sample that field on the same device. The WebGL2 pass uses a second framebuffer. WebGPU encodes both passes in one command buffer. Both write diagnostic depth to R32F alongside a depth attachment. The reflected light still comes from the original HDR image. The primary house view, its lit materials, shore, moving foliage and final display are outside this trial. The [breeze](../2026-12-29-mirror-wind/README.md) is frozen at 4:15 pm.

## What changed in the waves

The reference for each API uses that same water shader reading the depth captured in the house. I changed only the source of depth. At each camera I checked four wave times across half a second, then reversed the API and camera orders. Both runs produced identical sample counts and image hashes. Rendering straight into the water pass gave the same pixels as uploading the previously reconstructed depth.

| Depth source          | Water pixels sampled at 720p | Changed by more than 2 levels | Largest change out of 255 |
| --------------------- | ---------------------------: | ----------------------------: | ------------------------: |
| WebGL2 reconstruction |                    8,561,736 |                             0 |                         1 |
| WebGPU reconstruction |                    8,561,749 |                            44 |                        19 |

[One restored sample](texels.csv) explains the larger differences in each affected camera. On approach it is at (115, 85), where the two depths are 0.42447 and 0.43302. On crossing it is at (307, 168), where the original sees sky and WebGPU sees a surface at the clip plane. Coordinates start at the lower left of the reflection.

At 3840 × 2160 those two cameras together gave 294 WebGPU pixels over two levels across eight frames, with a peak change of 31. For each camera I copied just the largest depth disagreement from the original buffer into the reconstructed one. Every channel came back to within a single level at both resolutions. This isolates the cause. The experiment never patches a live camera. Setting every depth to sky instead changed more than 3.8 million water pixels by over two levels at 720p on each backend.

[Comparing the APIs to each other](across.csv) is a separate check. At the first wave time across five views, 194 shared water pixels differed by more than two levels and 13 differed in coverage. Those counts include the two water shader implementations as well as the depth sources.

The [rasterization trace](EDGES.md) follows these two differences down to individual triangles.

## Cost of the pair

![First draw including setup and warm median for each of the five views, with a separate point for each run order.](timing.svg)

[The timings](water.csv) include one readback per four frames. On each fixed camera the water advances by 1/30 second per frame over 16 states, repeated over twenty batches. Geometry and transforms are uploaded once, then drawn on every frame. Across the ten camera and order combinations, the medians of the warm medians were 1.263 ms in WebGL2 and 1.256 ms in WebGPU. WebGL2 finished sooner in four of ten pairs. The first pass, including device setup, shader preparation, control textures and input uploads, took a median of 71.55 ms and 333.5 ms respectively. Parsing and preparing the captured arrays precedes that timer. The packed geometry counts exclude textures, render targets, driver storage and all other scene assets.

Keep WebGL2. This narrow timing comparison gives little reason to switch. Next, replace the saved HDR color with the actual material draws and check the clipped edges before measuring the whole view.

## Repeat

The driver checks for an NVIDIA adapter and uses ANGLE with D3D11 on Windows. Use a fresh output directory and run from the site root with Playwright Chromium, Python, Pillow and NumPy. The two input archives are local on the PC. [Preparation](prepare.cjs) joins the [test driver](driver.cjs) to the earlier water shader builder. The driver reads the geometry and flora code from the existing study. [The frame test](experiment.mjs) checks both API controls. Each browser request is intercepted locally on a dedicated test origin. The original raw results live at `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-mirror-on-water/`.

```powershell
$study = "artwork/concepts/coastal-home/2026-12-29-mirror-on-water"
$archive = "C:/dev/site-takeover-worktrees/tools/out/2026-12-29"
$env:CAPTURES = "$archive-mirror-geometry"
$env:WINDS = "$archive-mirror-wind/run"
$env:NODE_PATH = Join-Path (Get-Location).Path "node_modules"
$env:OUT = Join-Path $env:TEMP ("mirror-water-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $env:OUT
Copy-Item "$study/experiment.mjs" $env:OUT
node "$study/prepare.cjs"
if ($LASTEXITCODE) { throw "Shader assembly failed" }
foreach ($order in "forward", "reverse") {
  node "$env:OUT/run.cjs" $order $order 720
  if ($LASTEXITCODE) { throw "Water comparison failed" }
}
node "$env:OUT/run.cjs" isolate forward 720 posed0-other0
if ($LASTEXITCODE) { throw "Depth diagnosis failed" }
node "$env:OUT/run.cjs" isolate4k reverse 2160 posed0-other0
if ($LASTEXITCODE) { throw "4K diagnosis failed" }
python "$study/compare.py"
python "$study/trace.py"
```

[The chart](timing.py) reads the archived water.csv beside it. From the repository root, run `python "$study/timing.py"` to rebuild it.

[Comparison](compare.py) checks the two run orders, positive controls and direct texture path before writing the three tables.
