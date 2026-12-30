# How much does the reflected rock cost?

One piece of the mirror turned out to be inexpensive to redraw and slow to prepare. The [cliff foundation](../2026-12-29-foundation-wgsl/README.md) took **0.188 ms per pass** on the GPU once ready. The first image took **747 ms** from parsed inputs. The medians cover the same four indexed draws at five cameras in both orders. Each pass clears and stores one 384 × 384 HDR image and depth, with 109,795 triangles.

## Check the image first

The [runner](cost.cjs) uses the original three WGSL files. I removed the two extra outputs used to inspect albedo and normals. Each first and last color image matched the corresponding three-output WebGPU capture byte for byte, including alpha. The page never sees the expected images. This checks the change in outputs. The [earlier comparison against WebGL](../2026-12-29-foundation-wgsl/README.md) still applies.

## Time after startup

Each cell is milliseconds per pass. Each observation is a batch of 16 passes divided by 16. The tails describe these batch averages. They cannot tell us how long the slowest individual frame took.

| Camera order | GPU median | GPU p95 | Synchronized median | Synchronized p95 |
| ------------ | ---------: | ------: | ------------------: | ---------------: |
| Forward      |      0.188 |   0.246 |               0.315 |            0.434 |
| Reverse      |      0.184 |   0.242 |               0.340 |            0.435 |
| Together     |      0.188 |   0.242 |               0.322 |            0.435 |

[Ten runs](runs.csv) in Chromium 145.0.7632.6 on NVIDIA Ampere. Each launched a fresh browser and device. I warmed up for eight batches and measured 64 more with the same inputs already on the GPU. The [640 observations](batches.csv) give the span between first pass start and last pass end, the sum of individual GPU intervals, and wall time for encoding, submitting and waiting for queue completion. Timestamp resolution and readback happen afterward. The observed GPU clock advanced in steps of 65,536 ns. The GPU span includes any gaps between passes. The median of the summed intervals per pass was 0.184 ms.

## First image

I started the clock just before asking for the adapter, after reading and parsing the local fixture. The clock stopped when the first four draws finished on the GPU. The median was 747 ms, range 580–830 ms. A separate first pilot took 1,551 ms. I kept that measurement in the table and left it out of the ten-run distribution. Browser and driver caches may carry across runs.

| Stage                                          | Median ms |
| ---------------------------------------------- | --------: |
| Request adapter and device                     |       160 |
| Create shader module and pipeline              |       518 |
| Decode arrays, allocate, enqueue uploads       |        39 |
| Submit first draw group and finish queued work |        27 |

The stage medians are independent. Uploads may overlap setup. The result excludes browser launch, fixture transport, parsing, diagnostic readback and presentation.

## Resources

The pass requests **27,914,056 bytes** plus 147,456 `depth24plus` texels. The depth format leaves physical storage to the implementation.

| Resource                    |      Bytes |
| --------------------------- | ---------: |
| Vertex and index buffers    |  3,508,104 |
| Uniform and storage buffers |    157,632 |
| 2048 × 2048 packed shadow   | 16,777,216 |
| Prefiltered environment     |  6,291,456 |
| HDR color target            |  1,179,648 |

Lights and environment maps would be shared in a whole scene. These counts exclude driver allocations, staging, the diagnostic readback buffer and timestamp instrumentation. They describe requested contents. Actual GPU residency is unknown. The experiment excludes generating the maps, updating animation, the other house draws, water and post-processing. No change to the visitor’s renderer follows from these times alone.

## Repeat

Run `python report.py` here to check the tables and recompute the summaries. To measure again, first save the [foundation inputs and full WebGPU output](../2026-12-29-foundation-wgsl/README.md). From the repository root choose a new output folder, set WORK to the capture root and RUN to the name of its three-output run. The script checks all four draws on each view and refuses mismatched images. WebGPU timestamp queries and the original adapter family are required to reproduce these tables.

```powershell
$env:NODE_PATH = (Resolve-Path node_modules).Path
$env:STUDY = (Resolve-Path artwork/concepts/coastal-home/2026-12-29-foundation-wgsl).Path
$study = (Resolve-Path artwork/concepts/coastal-home/2026-12-29-wg-cost).Path
New-Item -ItemType Directory -Path $env:OUT
foreach ($order in "pilot","forward","reverse") {
  node "$study/cost.cjs" $order
  if ($LASTEXITCODE) { throw "Measurement failed" }
}
Push-Location $env:OUT
try { python "$study/report.py" . } finally { Pop-Location }
```

Raw observations and images are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-wg-cost/`.
