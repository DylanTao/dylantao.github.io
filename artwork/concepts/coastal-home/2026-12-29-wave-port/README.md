# Does a moving Pacific survive a backend change?

29 December 2026 · Y21 · isolated from the site, based on `97a08dd36`.

**Keep the current WebGL renderer.** On the tested Windows machine, the WebGPU version took longer in both API orders at every size. The comparison also exposed isolated bright pixels in the GLSL ripples. Computing the interpolation fraction from the same integer cell used by the noise hash brought the worst 4K channel difference down from 146 to 5. This is a candidate for a separate on-site test.

![Three points on a two-second camera move, WebGL and WebGPU beside an amplified difference image](waves.webp)

[Watch the two-second crossing](moving.webm). The three columns show the original GLSL, the WGSL version, then an amplified difference. Orange marks differences. One level of the largest absolute RGB difference becomes 72 red, 23 green and 8 blue levels before clipping. The previews are reduced and lossy. Measurements use the full uncompressed framebuffers.

## What ran

- The site’s 400 m ocean with the surf grid enabled, 25,921 vertices and 51,200 triangles. `surface.mjs` reconstructs the nonuniform 160 × 160 mesh from `environment.mjs`, `shoreGridZ`, and the checked-in beach manifest. A perspective camera travels 4 m sideways, 4 m out to sea and descends from 3.8 m to 1.45 m above mean water level. It looks offshore throughout.
- The GLSL uses the site's `oceanFieldGLSL`, the gust and ripple part of `oceanRipplesGLSL`, and the sea noise, dielectric Fresnel and water-column functions from `sea-optics.mjs`. The WGSL uses the same typed arrays and wind constants. Both displace vertices, evaluate ten directional components and twelve ripples per pixel, turn the wind sea, and feed unresolved slope variance into roughness. One clear 14 m column uses the site's optical constants, with no return from the bottom.
- A common diagnostic sky, sun lobe and display curve make the slopes visible. This excludes the house, actual reflected geometry, shore solver, foam, rain, wakes, stochastic glints, shadows and postprocessing. This experiment covers a single moving draw. It cannot predict whole-site speed or establish equivalence of complete materials.

## Measured on Chromium 145.0.7632.6

WebGL 2 used ANGLE D3D11 on the RTX 3080 Ti. WebGPU reported NVIDIA Ampere. Each order got a fresh Chromium process. The time columns list GL-first then GPU-first. Both orders yielded the same pixel metrics.

| Resolution  | WebGL ms/frame | WebGPU ms/frame | Maximum frame MAE | Maximum signed-change MAE | Peak before → after |
| ----------- | -------------: | --------------: | ----------------: | ------------------------: | ------------------: |
| 1280 × 720  |  0.163 / 0.188 |   0.500 / 0.550 |          0.003413 |                  0.006736 |            137 → 15 |
| 2560 × 1440 |  0.481 / 0.481 |   0.738 / 0.763 |          0.005246 |                  0.009756 |              88 → 4 |
| 3840 × 2160 |  0.956 / 0.863 |   1.138 / 1.175 |          0.006561 |                  0.012810 |             146 → 5 |

The table uses the original shaders except for the after column. With the GLSL change the 4K WebGL medians were 0.888 / 0.856 ms. There is no clear evidence of a speed change from this adjustment. Offscreen RGBA8, single sample, depth24 / depth24plus. Each renderer warmed up for 16 frames. Medians use 24 eight-frame batches with a different uniform block per frame and one synchronized pixel readback per batch. Timings cover submission, execution and readback latency together. WebGPU writes and submits every frame before the next update. Browser scheduling, readback, driver caches and machine load affect these numbers. The JSON includes p95, single-frame synchronization and initialization through the first pixel. When run first, WebGL took 143–369 ms across both variants and WebGPU took 320–540 ms. Running second can reuse process setup. The probe requires hardware WebGPU and leaves the existing site fallback untouched. No estimates of screen FPS or shader-only GPU time follow from these timings.

The color target alone is 33,177,600 bytes at 4K. The mesh uses 311,052 position bytes and 307,200 index bytes. Each WebGPU input block is 864 bytes. These are payload sizes. Depth, hidden allocations, staging, and the two contexts in the measuring harness all add memory.

## Finding the isolated flashes

At 720p both orders covered 49 samples over two seconds at 24 Hz. The larger sizes sampled start, midpoint and end. Every size also had an anchor, a time-only step of 250 ms, and a fixed-time change from afternoon to early morning wind. For the two latter controls the WebGL mean change at 720p was 29.93 and 28.94 levels. All pixels were covered in both APIs. The timing inputs followed the full trajectory at all sizes.

The original averages hid a peak of 137 at pixel (399, 250) in frame 4. A second draw encoded each triangle ID in green and blue and kept the red channel. Both chose triangle 5595. Quantized position fractions and footprint agreed, but the second phase-noise value was 192 against 66. The same-face disagreement also occurred at the worst pixels at 1440p and 4K. The diagnostic expands the index buffer only for these probes and verifies red at the suspect locations.

In the lab only, replacing GLSL `fract(p)` by `clamp(p - vec2(ivec2(i)), 0., 1.)` where `i = floor(p)` ties the fraction to the cell hash. The WGSL stayed fixed. A plausible mechanism is inconsistent rounding of separate fraction and floor expressions near an integer boundary. The measurements do not identify a specific compiler optimization. At the disputed 720p pixel the second value now agrees at 66, and the red channel agrees at 33. In those three replays every same-face pixel agreed within one red level. Some edge pixels still selected different faces. Across the full experiment, the worst 4K frame went from 15 pixels over two levels to two. Keep the original site unchanged until this is tested in the full optical shader, including caustics, the view from below, and a second GPU family.

The gates require complete coverage, mean absolute RGB error below 0.1 on a 0–255 scale, fewer than 0.1% of pixels over two levels, and motion above one level. For consecutive frames the error is the mean absolute difference between the two APIs’ signed changes. It must stay below 0.2, with fewer than 0.2% of pixels over four levels. These are engineering checks. Tiny, high-contrast outliers can pass, so the peak and the diagnostic replays matter.

## Reproduce

From the repository root with Playwright and its full Chromium installed, use new output directories. The harness intercepts all requests locally, including the loopback origin. It uses worktree assets, starts no server and never contacts the live site.

```powershell
$lab = 'artwork/concepts/coastal-home/2026-12-29-wave-port'
$base = Join-Path $env:TEMP ('wave-' + [guid]::NewGuid())
$env:OUT = Join-Path $base 'original'
node "$lab/run.cjs"
# Optional VP9 preview. FFMPEG may point to Playwright's ffmpeg executable.
node "$lab/reel.cjs"
$env:OUT = Join-Path $base 'coherent'
node "$lab/run.cjs" --coherent-gl
$env:DIAGNOSE = Join-Path $base 'original'
$env:OUT = Join-Path $base 'probe-original'
node "$lab/run.cjs"
$env:OUT = Join-Path $base 'probe-coherent'
node "$lab/run.cjs" --coherent-gl
Remove-Item Env:DIAGNOSE
```

[Original results](original.json) · [Cell-coherent GLSL](coherent.json) · [Original replay](probe-original.json) · [Cell-coherent replay](probe-coherent.json). The two timing reports include input hashes, first draw, warm samples and the worst pixel. Raw per-frame logs and full PNGs stay in the chosen output folder.
