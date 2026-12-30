# A WebGPU port of the cliff foundation

The [omission experiment](../2026-12-29-reflection-color/README.md) identified four foundation draws as the largest visible source of reflected rock. This experiment ports those four draws, 109,795 triangles per camera. The shader reads real geometry, lighting and textures. It never sees the reference image. All tests ran in local Chromium on NVIDIA Ampere. The production site is unchanged.

![The isolated cliff and the full mirror for the WebGL reference, WGSL port and unweathered control](foundation.png)

The two left columns preserve the darker intertidal band. The right column uses unweathered vertex albedo under the same lighting and bumped normals. All panels use the same exposure and sRGB display transfer. The bottom row shows the reflection before the waves distort it.

## Results

| Comparison                               |   Samples | Any RGB difference | Largest channel difference |
| ---------------------------------------- | --------: | -----------------: | -------------------------: |
| Isolated foundation, linear HDR          |   192,772 |                 74 |                 0.00024414 |
| Paired full mirror, linear HDR           |   737,280 |                 65 |                 0.00024414 |
| Paired moving water, 8-bit               | 8,562,067 |                 21 |                          1 |
| Paired moving water, unweathered control | 8,562,067 |          5,849,092 |                         25 |

The five 384 × 384 mirror views have zero foundation coverage differences. Mean absolute RGB error on jointly covered foundation texels was 0.0000000126. Unweathered albedo increased it to 0.01444. The same control changed 2,400,324 water pixels by more than two codes. Reference and port repeats were exact. All 15 consecutive wave comparisons showed motion.

A second page load matters. Comparing the new live mirror against a replay of the original **WebGL** material changed 29,688 mirror texels across two views and 24,353 water pixels by one code. Replaying the **WebGPU** result against that same live mirror changed 24,366 water pixels by at most one code. The paired trial substitutes both saved results into the same scene, removing that between-load variation from the shader comparison. The cause of the between-load shift remains open.

## What ran

1. `capture.js` wraps the real reflection draw in the [camera harness](../2026-12-29-reflected/frames.cjs). It preserves triangle order, normal and color attributes, active uniforms, three static light-field textures, the 2048 × 2048 packed shadow map and the 768 × 1024 prefiltered environment. It reads the four draws in isolation with the same oblique projection and depth state. Shader taps record linear color, albedo, normal, roughness and lighting diagnostics. The final repeat checks for changes.
2. `full.cjs` removes all reference and diagnostic images before sending the data to an isolated WebGPU browser page. `material.wgsl` computes sandstone weathering, tidal film and derivative normals from the site’s `realism.mjs`. `incident.wgsl` reconstructs the probes, moment visibility, shadows, environment reflection and lamps from the inputs used by `static-light-field.mjs`, `light-installations.mjs` and the linked Three.js standard material. `shade.wgsl` evaluates direct and indirect lighting, scattering and fog. The mesh uses the same double-sided depth test. Reversing clip Y and front winding keeps texture rows and derivative signs consistent.
3. `inject.js` replaces the final color on the four original draws. The scene still applies its real depth tests and subsequent transparent layers. `water.cjs` reuses the previous WGSL wave pass at four offsets spaced 1/30 second apart per camera, at 1280 × 720. Only the waves advance within each sequence. The rest of the mirror and its depth still come from WebGL.

The evidence is specific to the realistic look at the sampled afternoon time. The five cameras have zero metalness, contact shading off, three stone octaves and identity environment rotation. The runner rejects unsupported variants. The experiment leaves shadow and environment generation, all other materials, live updates, other GPUs, night lighting and performance unverified. The next useful comparison would port the two main carved sandstone draws, then check a second light state. Preserve the unweathered control and the separate between-load measurement.

## Reproduce

Run `python verify.py` in this archive without WORK or RUN to check the committed tables. It checks the paired mirror and material errors against 1/1024 linear, coverage equality, a two-code water tolerance and controls. These are checks for this fixture. For a fresh capture, serve the local site on port 8080 and run the following from the repository root. Set STUDY to this archive directory and WORK to a fresh external folder. The Python scripts use NumPy and Pillow. The optional figure uses Segoe UI.

```powershell
$env:NODE_PATH=(Resolve-Path node_modules).Path
$env:RUN="trial"
$env:SWAP="1"
New-Item -ItemType Directory -Path $env:WORK
node "$env:STUDY/prepare.cjs"
$env:OUT="$env:WORK/raw-approach"
node "$env:WORK/frames.cjs"
$env:OUT="$env:WORK/raw-crossing"
node "$env:WORK/frames.cjs" --check
node "$env:STUDY/full.cjs" $env:RUN
node "$env:STUDY/inject.cjs"
$env:OUT="$env:WORK/swap-approach"
node "$env:WORK/swap.cjs"
$env:OUT="$env:WORK/swap-crossing"
node "$env:WORK/swap.cjs" --check
node "$env:STUDY/water.cjs"
node "$env:STUDY/water.cjs" --paired
python "$env:STUDY/compare.py"
python "$env:STUDY/verify.py"
python "$env:STUDY/proof.py"
```

The archived tables are the run's `compare.csv`, `water-test/waves.csv` and `water-paired/waves.csv` (saved as `paired.csv`). Keep generated runners, full captures and buffers outside the repository.
