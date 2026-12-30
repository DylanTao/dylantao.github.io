# Four draws on one graphics card

The [foundation](../2026-12-29-foundation-wgsl/README.md) is the rock that catches the light at the waterline. I measured how long it takes to draw its reflection on one RTX 3080 Ti using two rendering APIs. The WebGPU port finished sooner at each of the five cameras in both run orders. The difference in median wall time was **0.083 ms** per pass. The larger question is still open. The rest of the building and the water take their own time.

## Repeated draws

Each pass drew 109,795 triangles in four indexed draws into a 384 × 384 half-float RGBA image with depth. Both implementations cleared the image and depth each time. After eight warmup batches I timed 64 batches of 16 passes per camera per API. Each cell gives the median and 95th percentile of the batch averages in milliseconds per pass.

| Camera order          | WebGL2 device | WebGPU device | WebGL2 synchronized | WebGPU synchronized |
| --------------------- | ------------: | ------------: | ------------------: | ------------------: |
| Forward, WebGL2 first | 0.323 / 0.425 | 0.188 / 0.242 |       0.398 / 0.488 |       0.312 / 0.410 |
| Reverse, WebGPU first | 0.324 / 0.408 | 0.193 / 0.238 |       0.396 / 0.483 |       0.319 / 0.437 |
| Both orders           | 0.324 / 0.410 | 0.193 / 0.242 |       0.397 / 0.488 |       0.314 / 0.434 |

The [1,280 batch measurements](batches.csv) retain the tails. The last crossing camera had an unusually variable WebGL2 run. Its synchronized p95 was 0.871 ms in forward order and 0.495 ms on the repeat. I kept both. With two orders I cannot tell why it varied.

## First image

Each case used a fresh Chromium 145.0.7632.6 process. The clock started after parsing the local file, before requesting a WebGL2 context or a WebGPU adapter. It included creating the program, decoding and uploading buffers, issuing the first four draws and waiting for the GPU. The first image took a median **2,142 ms** on WebGL2 and **680 ms** on WebGPU. The ranges were 1,807–2,967 ms and 551–761 ms.

Compilation and linking dominated the WebGL2 run, with a median of 2,080 ms. Shader module and pipeline creation took a median of 470 ms in WebGPU. The original GLSL includes the general Three.js material path. The WGSL implements the particular features in these captures. The live site can share its program with other rock and prepare it ahead of time. Loading the page, waiting on the network, building light maps, presenting pixels and the rest of the scene are outside this measurement. Driver cache state may carry between launches. The [run table](runs.csv) includes one WebGL2 pilot, excluded from the results.

## How the comparison works

- Each camera ran once on each API before moving on to the next. The second trip reversed both camera and API order.
- The [WebGL2 replay](pair.cjs) uses the recorded vertex and fragment programs, five textures, uniform values and original draw order. Contact shading is off and its unused sampler has a 1 × 1 texture. All draws share every uniform except diffuse color and the coastal soil setting. The [single-output WebGPU renderer](../2026-12-29-wg-cost/cost.cjs) uses the same inputs with a bind group per draw. Its resource counts are in the [first experiment](../2026-12-29-wg-cost/README.md).
- All 40 first and last images matched their own API's original HDR result byte for byte. The reference images stayed outside the rendering process. The small [differences between the APIs](../2026-12-29-foundation-wgsl/compare.csv) remain.
- WebGL2 measured the batch with `EXT_disjoint_timer_query_webgl2` and checked for disjoint time. WebGPU measured first pass start to last pass end with timestamp queries. Its observed interval step was 65,536 ns. These spans can include gaps. The wall timer includes encoding and submission, then a flushed fence on WebGL2 or queue completion on WebGPU. Browser scheduling and synchronization differ. Reading timing queries and saving the images happened outside both timers.

## Repeat

Run `python report.py` here to check the two tables and recompute the distribution. For a new measurement, WORK must contain the original [foundation captures](../2026-12-29-foundation-wgsl/README.md), the linked `vertex.glsl` and `fragment.glsl` saved before the diagnostic injection, and the named three-output RUN. The PC keeps this set under `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-foundation-wgsl/` with RUN set to `final`. Set OUT to a fresh absolute directory. From the repository root run the following.

```powershell
$env:NODE_PATH = (Resolve-Path node_modules).Path
$env:STUDY = (Resolve-Path artwork/concepts/coastal-home/2026-12-29-foundation-wgsl).Path
$env:GPU_STUDY = (Resolve-Path artwork/concepts/coastal-home/2026-12-29-wg-cost).Path
$study = (Resolve-Path artwork/concepts/coastal-home/2026-12-29-foundation-paired).Path
New-Item -ItemType Directory -Path $env:OUT
foreach ($order in "pilot","forward","reverse") {
  node "$study/pair.cjs" $order
  if ($LASTEXITCODE) { throw "Measurement failed" }
}
Push-Location $env:OUT
try { python "$study/report.py" . } finally { Pop-Location }
```

The PC keeps raw timings and HDR comparisons in `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-foundation-paired/`.
