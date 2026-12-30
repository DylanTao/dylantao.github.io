# Where the wet beach disappeared

The [eight-draw mirror](../2026-12-29-mainland-wgsl/README.md) gained three more real coast draws. This exposed a bug in the original WebGL beach. The shader applied wave wetness and stranded foam first. The procedural sand then replaced both color and roughness. **Turning off the swash changed zero pixels** in ten original mirrors and zero samples through moving water.

![A magnified reflection at two times of day. A darker strip follows the wet edge when the wave layer is applied after the sand.](shore.png)

The [native experiment](shores.csv) makes three passes in the same frame, then repeats the first. It draws the original material, zeros the two sampled swash outputs, then reapplies the existing color and roughness expressions after the sand. It changes no constants. The repeat agrees exactly. Reordering changed 5,405 mirror texels, including 5,139 by more than 1/1024 on a linear channel. In the [wave replay](waves.csv) that changed 234,532 of 17,124,134 samples by more than two display codes. These are samples over multiple times, not distinct screen locations.

The figure shows the first crossing in December and April, before wave distortion. Both crops use the same sRGB transfer. The native intervention demonstrates the effect of changing order. The main camera check below uses the corrected material.

## Eleven real draws

The trial uses 384 × 384 mirrors in Chromium on NVIDIA Ampere at five camera positions in each light state. December 25, 2026 at 16:15 Pacific has aperture light. April 2, 2026 at 12:53 Pacific has the sun patch. The same linked programs provide the vertex attributes, matrices, material parameters, environment, light field, packed shadow texture, well and swash inputs. The replay receives no reference frames. It derives a material label from each mesh name.

| Draws                    | Triangles per view | Covered samples | Any linear RGB difference |
| ------------------------ | -----------------: | --------------: | ------------------------: |
| Eight earlier rock draws |            207,766 |         583,156 |                       170 |
| Dry beach                |              5,732 |           8,960 |                         5 |
| Tideline                 |             12,188 |           5,618 |                         3 |
| Tide pool glass          |                124 |               4 |                         0 |

The [group results](groups.csv) cover 225,810 triangles per view. Only four glass samples survive. A close view of the pool is still needed. The earlier material is reproduced by porting the final sand assignments, grain, drift, bump, roughness and metal-dependent glass scattering. All [isolated comparisons](compare.csv) keep exact coverage and labels. Linear color, albedo, normals and roughness stay within 1/2048. Substituting raw base colors for the three new draws leaves all rock samples unchanged.

- With both isolated outputs inserted into the same live mirror, 63 of 17,124,134 moving-water samples differ by one code. The base-color control changes 211,706 by more than two.
- The [frozen check](frozen.csv) replaces only exact original RGBA matches whose depths agree to one 24-bit step. It admits 508,235 texels across ten frames. Of 17,124,134 moving-water samples, 64 differ by one code. The frozen `reference` column holds the new-draw base-color control and `control` resets all eleven draws.
- **Independent visits fail.** The substitutions from separate loads differ from the native mirror by more than 1/1024 at 6,414 texels. Both WebGL and WGSL substitutions miss the two-code tolerance on 113,009 moving-water samples. The visits have different frame timing. Even the second approach has 408 fewer solid texels on the substitution visit. This trial did not isolate a cause. The [earlier bias experiment](../2026-12-29-mirror-cause/README.md) uses deliberately matched frame numbers.

## Pilot with the wave layer restored

The [second shader](swash.wgsl) reads the captured 60 × 58 half-float atlas, shoreline and pool exclusions. It applies the existing wetness, stranded foam and roughness after procedural sand. The [pilot](swash.csv) tests the first approach in each light, where the original native full mirrors match exactly across visits. The later visit did not record a second swash atlas. These measurements describe the outputs and cannot establish identical simulation state.

A depth-only assignment fails at 66 texels even before adding swash. It can overwrite a pixel where another surface contributed color without writing depth. The frozen rule above admits 2,407 beach texels across both views. Replacing just those texels with the new WGSL result and comparing the **entire** mirrors with the reordered native pass leaves ten of 294,912 different, with a peak of 0.00079346. This is below 1/1024. Broader camera coverage and matched wave inputs remain open. This is a renderer study with no runtime or speed claim.

## The main camera

The shore at the cove showed another problem. A dotted line crossed the sand between the seals and the bird. The two pieces of sand share a boundary. Compression stored their heights and distances on slightly different grids. The [mesh check](../../../../test/coastal-north-cap.test.mjs) found 252 corresponding vertices between 1.93 and 8.29 mm apart. I moved only those vertices on the tidal side to the dry side. All 251 edges now meet. A changed mesh has to pass every check before the first vertex moves.

| Same view with the wave layer restored                                         | After joining the sand                                  |
| ------------------------------------------------------------------------------ | ------------------------------------------------------- |
| ![A dotted line runs from the seals toward the centre of the beach.](seam.png) | ![The uninterrupted sand in the same view.](joined.png) |

In [two fixed views](view.json) I turned the wave effect off for sand alone, on, then off again. At 1024 × 640, the exposed sand and its reflection changed 18,870 pixels at the cove and 38,169 by the rocks by more than two levels in at least one display channel. Repeating the first state gave the same pixels in both views. The [earlier check](view-before-seam.json) preserved the gap. These tests use the local WebGL house. They establish the effect of the layer and the repair. The eleven-draw comparison above used the earlier geometry.

Run `node artwork/concepts/coastal-home/2026-12-29-beach-wgsl/line.cjs PATH_TO_EMPTY_FOLDER` from the root with the preview on port 8080. The extra uniform lives only in the test browser. The room label follows the selected room even when this lab camera is outside.

## Reproduce

Run `python verify.py --paired-only` here for the archived matched checks. The default `python verify.py` also enforces the cross-visit gate and returns failure on this record.

To repeat the original geometry as well as the material, use the original checkout. The run used checkout `703209987f1b2d91abbf4e875ee7ef5041688020` with the original swash installer served at `http://127.0.0.1:8080/`. From the repository root, use a new empty external `LAB` folder. Existing tools are Node, Playwright Chromium, Python, NumPy and Matplotlib. Keep all raw textures and frame buffers outside the checkout.

After a site fix, `--legacy-beach` reads only that earlier installer with `git show` and serves it inside the experiment browser. It does not alter working files. The rest of the site still comes from the server. For the original checkout omit that flag. The generation guards expect the earlier procedural shader structure.

```powershell
$env:STUDY=(Resolve-Path artwork/concepts/coastal-home/2026-12-29-beach-wgsl).Path
$env:NODE_PATH=(Resolve-Path node_modules).Path
$env:RUN="r1"
$env:SWAP="1"
foreach ($light in "winter","solar") {
  $env:WORK="$env:LAB/$light"
  New-Item -ItemType Directory -Path $env:WORK
  if ($light -eq "solar") { node "$env:STUDY/prepare.cjs" --legacy-beach --noon }
  else { node "$env:STUDY/prepare.cjs" --legacy-beach }
  $env:OUT="$env:WORK/raw-approach"
  node "$env:WORK/frames.cjs"
  $env:OUT="$env:WORK/raw-crossing"
  node "$env:WORK/frames.cjs" --check
  node "$env:WORK/full.cjs" $env:RUN
  node "$env:WORK/inject.cjs"
  $env:OUT="$env:WORK/swap-approach"
  node "$env:WORK/swap.cjs"
  $env:OUT="$env:WORK/swap-crossing"
  node "$env:WORK/swap.cjs" --check
  python "$env:WORK/compare.py"
  node "$env:WORK/depth.cjs"
  python "$env:WORK/frozen.py"
  node "$env:WORK/water.cjs"
  node "$env:WORK/water.cjs" --paired
  node "$env:STUDY/repaired.cjs"
  node "$env:WORK/swash.cjs" sw1 --pilot
  $env:WORK="$env:WORK/frozen"
  node "$env:LAB/$light/water.cjs"
}
python "$env:STUDY/collect.py"
python "$env:STUDY/swash.py"
python "$env:STUDY/proof.py"
python "$env:STUDY/verify.py" --tables "$env:LAB/tables"
```

The runner reuses the earlier studies through [guarded generation](prepare.cjs). A fresh run can have different cross-visit counts, including an unequal first approach. Inspect the baseline checks before interpreting those pilot results.
