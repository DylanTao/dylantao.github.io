# Drawing the house a second time

December 29, 2026 · [Y21](../../../../docs/todo.md#the-3d-quality-plan-3d-a-to-3d-m) · [The waves that read the mirror](../2026-12-29-reflected/README.md)

The water picks up a second view of the house. I wanted to separate the cost of submitting the geometry for that view from the cost of bending its reflection in the waves. The mirror measures 384 pixels on each side. The renderer still submits between 1.28 and 1.71 million triangles to draw it.

![Five mirrors at the cliff, with the depth differences and the cost of drawing the geometry in each view.](depth.svg)

## What I would keep

Keep WebGL2. It finished sooner in nine of ten comparisons, including against WebGPU with a reusable set of draw commands. On approach frame seven, reversing the order changed the result. WebGL2 took 0.59 ms in one run and 1.73 ms in the other. Its own GPU timer rose from 0.16 to 0.69 ms. Two orders do not tell us why.

| Method                      | First pass with setup | Repeated pass |
| --------------------------- | --------------------: | ------------: |
| WebGL2                      |               55.7 ms |       0.78 ms |
| WebGPU                      |              183.7 ms |       1.26 ms |
| WebGPU with a render bundle |              188.4 ms |       1.03 ms |

These are medians across the ten views and run orders on an RTX 3080 Ti. For repeated draws I timed twenty batches of four per view, with a one-pixel readback after each batch, and took the median of the ten medians. [All thirty runs](timings.csv) include the 95th percentile within each run and a separate set of device timings. WebGPU's device timer moved in steps of about 0.066 ms here, too coarse to rank the fastest draws. The readback includes browser work and synchronization. The house does not read back a pixel during an ordinary frame.

Setup starts after parsing the capture and packing the arrays. It includes getting the device, uploading the data, preparing the shaders and drawing once. The three passes requested the same 28.4 to 39.7 MB of vertex, index and transform buffers for each view. That excludes render targets, driver overhead and the graphics memory used by the rest of the house.

## Where the depths disagree

I sampled three positions on the approach and two on the crossing. The [capture](capture.js) records the projection after clipping to the water, the visible objects in drawing order, their geometry, ranges, posed vertices and instance matrices. The count matches the live triangle counter for each frame. Two further calls per view submitted no triangles and wrote no depth. I left them out.

The [replay](replay.cjs) keeps the camera, geometry, face culling, depth test, depth writes and polygon offset. It packs positions into one buffer and indices into another. Poses and transforms are fixed during each batch. A render bundle can therefore repeat the same commands. In the house, a moving observer can change the visible set and the cost of rebuilding that list matters.

Neither trial runs the scene's material shaders, cutouts, lighting or post-processing. Against the original capture the WebGL2 replay differs by more than 0.00001 in normalized depth at 36 to 292 pixels out of 147,456. The silhouettes differ at up to 98 pixels, using the earlier mirror study's 0.99998 depth cutoff. A test that only compares the two replays would miss most of this difference.

- The two WebGPU paths gave identical depth images. Reversing the run order also preserved the images for each method.
- The WebGL2 and WebGPU silhouettes agree in four views. In the first crossing frame, one pixel at column 307 and row 168 from the lower left reads 1 in both the original and WebGL2, and 0 in WebGPU.
- The first floating-point diagnostic on that crossing had a single out-of-range sample at −0.000000000924. The final diagnostic shaders both bound their reported fragment depth to the normalized range. Neither changes the depth test. I repeated all runs after this change. Combining the projection rows in double precision before upload also left that pixel in disagreement.

The next question is which material changes the silhouette near the top of the reflected house. Keep the live image beside both replays when adding the materials. These timings cannot predict the frame rate for a port of the full scene.

## Repeating the trial

Run from the site root with the local preview on port 8080. Give the run a fresh directory. The archived run lives on this PC in `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-mirror-geometry/`. The lab hooks are confined to Playwright and the site ships none of this instrumentation.

```powershell
$study = "artwork/concepts/coastal-home/2026-12-29-mirror-geometry"
$frames = "artwork/concepts/coastal-home/2026-12-29-reflected/frames.cjs"
$base = Join-Path $env:TEMP ("mirror-" + [guid]::NewGuid())
$env:OUT = Join-Path $base "posed"
node $frames --geometry
$env:OUT = Join-Path $base "other"
node $frames --geometry --check
$env:OUT = $base
foreach ($folder in "posed","other") {
  foreach ($api in "gl","gpu","bundle") {
    node "$study/replay.cjs" $api $folder "forward-$api"
  }
  foreach ($api in "bundle","gpu","gl") {
    node "$study/replay.cjs" $api $folder "reverse-$api"
  }
  node "$study/replay.cjs" premap $folder premap
}
node "$study/compare.cjs"
```

[The plot](plot.cjs) uses the archived timing table and the original depth buffers. Run it with the original directory in `OUT` to reproduce the figure.
