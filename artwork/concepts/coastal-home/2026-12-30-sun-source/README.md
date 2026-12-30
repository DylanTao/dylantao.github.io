# Rebuilding the light on the coast

The previous [sandstone comparison](../2026-12-30-rock-display/README.md) handed WebGPU five textures from WebGL. This run regenerates all five. The reference renderer still supplies scene geometry, draw order, camera state, transforms, animation parameters and material settings. A separate WebGL image is kept for scoring.

![Two renderings of the same eight rock surfaces, with a map of the last display bit at right.](afternoon.webp)

The second 1080p view shows the eight tested surfaces on a common matte. The empty area is outside the comparison. Each mint mark in the right panel means that at least one pixel in the corresponding 3 × 3 block differs by one display step. [Plotting code](../2026-12-30-rock-display/plate.py).

## What changed

- [The shadow camera](capture.cjs) records 1,304 draws with 1,644,688 submitted triangles. A second uncached WebGL shadow must reproduce the visitor's shadow exactly. [The WebGPU replay](../2026-12-30-sun-depth/README.md) starts from source geometry and transforms, including wind and skeletal motion. All 83,886,080 packed texels across the two sizes and four frames match. A historical control adds four frames of the earlier curtain shader. A separate [cloth regression](../2026-12-30-parallel-sun/README.md) shows why matching the original alone would have preserved a bug.
- [The reflected sky](../2026-12-30-sun-sky/README.md) uses the coast and sky models, including the ocean horizon and overlapping cube faces. The largest linear channel difference among 532,992 used texels was 1/1024. Removing the land pushed 296,036 over that limit.
- [Positions, visibility moments and lighting coefficients](../2026-12-30-sun-probes/README.md) come from the shipped light field, room schedule and daylight. All three matched at every pose. The reflected sun in the previous room still contributes to the outdoor shot.

## Results

| Resolution  | Covered pixels in three poses | Pixels one step apart by pose | Over one step | Peak error in frame changes |
| ----------- | ----------------------------: | ----------------------------- | ------------: | --------------------------: |
| 1280 × 720  |                     2,208,927 | 4,372 · 4,263 · 4,357         |             0 |                           1 |
| 1920 × 1080 |                     4,970,134 | 10,015 · 10,039 · 10,058      |             0 |                           2 |

Across 7,179,061 samples the largest linear RGB difference before haze was 0.0001511. After display conversion, 43,104 pixels differed by one channel step at most. Coverage, surface IDs and alpha agreed. The fourth frame repeated the third exactly in each renderer. [Measurements and hashes](comparison.json).

The result covers a clear June afternoon on one NVIDIA Ampere machine. The other visible objects, the uncovered background and live scheduling still need work. The GPU receives the same scene inputs as WebGL. This offline replay writes intermediary buffers to disk, so comparing its elapsed time against an interactive frame would mislead. Keep the current site renderer until a full moving view can be compared for cold startup, frame cost and memory.

## Reproduce

Run from the repository root with the local site on port 8080, Node 24, Chromium hardware rendering and Python with NumPy and Pillow. Use a new absolute directory outside the checkout for the raw captures. The two inputs to [the join](join.cjs) must have the same camera, geometry and depth. It checks the shadow and sky references, the sky error limit, repeatability and the three probe hashes before staging any data for the lit pass. An earlier main geometry capture is reusable only if the checks agree.

```powershell
$p = "artwork/concepts/coastal-home/2026-12-30"
$work = Join-Path $env:TEMP ("coastal-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $work
node "$p-sun-probes/verify-probes.mjs" --write "$work/probes"
foreach ($n in 2, 3) {
  $env:CLIFF_WIDTH = if ($n -eq 2) { "1280" } else { "1920" }
  node "$p-sun-source/capture.cjs" "$work/shadow$n"
  node "$p-sun-depth/replay.cjs" "$work/shadow$n" "$work/depth$n"
  node "$p-main-cliff/main-cliff.cjs" "$work/run$n"
  node "$p-lit-cliff/lit-shadow.cjs" "$work/shade$n" --capture
  if ($n -eq 2) { node "$p-sun-sky/sky.mjs" "$work/shade2" "$work/sky" 6 }
  node "$p-sun-source/join.cjs" "$work/shade$n" "$work/shadow$n" "$work/depth$n" "$work/sky" "$work/probes" "$work/run$n" "$work/join$n"
  node "$p-lit-cliff/lit-shadow.cjs" "$work/join$n" --replay
  $env:CLIFF_LIGHT = "$work/join$n"
  node "$p-air-cliff/air-cliff.mjs" "$work/run$n" "$work/air$n"
  node "$p-air-cliff/motion.mjs" "$work/air$n"
  Remove-Item Env:CLIFF_LIGHT
  node "$p-rock-display/display.cjs" "$work/run${n}b" "$work/air$n"
}
Remove-Item Env:CLIFF_WIDTH
python "$p-sun-source/verify.py" --measure $work "$work/result.json"
python "$p-rock-display/plate.py" "$work/run3b" "$work/afternoon.webp"
```

The recorded checksums describe this scene revision and adapter. To cross-check the retained records without the raw buffers, run `python artwork/concepts/coastal-home/2026-12-30-sun-source/verify.py --check artwork/concepts/coastal-home/2026-12-30-sun-source/comparison.json`. The full measurement also checks each handoff against the corresponding raw file.
