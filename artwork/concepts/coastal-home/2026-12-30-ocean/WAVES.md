# Where the normals diverged

The paired trial passed the 1/1024 limit on every visible ocean normal. The largest absolute component errors were 0.000002865 at 1280 × 720 and 0.000005220 at 1920 × 1080, rounded up. This covers 1,214,226 samples across five camera poses at each resolution. The opening views repeated exactly, as did geometry ownership and depth. The wave clock was frozen at three seconds, the wind clock at zero. This measures the response to camera motion under one daylight state.

At 1280 × 720 the original normal pass differed by more than 1/1024 at 30 of 373,629 visible water samples across five distinct views. A repeat of the opening view was checked separately. Every field below was measured on the same set of pixels. The first attachment of the diagnostic trial has to match the normal pass bit for bit, with the same IDs and depth. The WebGL tap also has to reproduce the original light buffer.

- Views 1 and 4 each had a single failing sample. Both APIs returned the same position, footprint and swash normal. The disagreement was in the two components of the short ripple slope. The second noise field was evaluated within three millionths of an integer grid line. At those two points, evaluating the 12 waves again in binary64 from the common coordinates and wind gave errors of 0.061551 and 0.118587 in WebGL, and 0.0000011 and 0.0000007 in WebGPU. This reference tests the slope formula given measured inputs. It does not validate the rasterizer.
- In view 2, 24 failures fell across five triangles sharing one vertex. The earlier all-vertex capture recorded a one-ULP difference in its displaced Z. A CPU replay from the R16F shoreline reproduced all 690 swash weights in the inner blend zone for each API. Of these, 638 differed. The polynomial order and rounded ramp width explain the differences. The triangle overlap alone cannot establish that vertex as the only cause.
- In view 3, one swash height differed despite identical world coordinates. Screen-space derivatives propagated the discrepancy through a four-pixel block. Explicit fused multiply-add for the sample centers removed the four failures while leaving ownership, depth and all off-water colors intact. Writing the reciprocal explicitly produced the same result.

The stable lattice change adds 41 to the integer hash cells and retains the fractional offset of the original coordinates. The split variant that used floor(p + 41) and fract(p) passed the two isolated samples but introduced another miss. It is rejected. The original fraction and cell must come from the same input.

## Reproduction

For a quick CPU check from the repository root, run `node "$lab/controls.cjs"` with `$lab` pointing to this folder. This reassembles the 15 measured shader variants and checks their identities against [controls.json](controls.json). It does not perform a new render. The [instrumented comparisons](fields.json) retain the matched outputs and numerical discrepancies by stage.

Run from the site root with Node 24 and Python with NumPy. Use the same external raw prefix, native visits, host and score script as the main experiment. Set $lab to the archive containing these files, $hostFile to its host.cjs and $stem to the external raw prefix. Use fresh output paths. The six-attachment diagnostic needs a device supporting 96 color bytes per sample. No production changes are applied.

```powershell
$check = "$stem-ocean-check"
$gl = "$stem-ocean-gl"
node "$lab/check-surface.cjs" $stem 2
node "$lab/check-surface.cjs" $stem 3
node "$lab/probes.cjs" $stem "$stem-shore-fill/native2" 2 "$stem-ocean-gpu/probe2" normal $hostFile
python -B "$lab/trace.py" $stem "$stem-ocean-gpu/probe2" 2
python -B "$lab/blend.py" $stem "$stem-beyond/stage-sum"
```

Run the GL capture first using the legacy shader and the tap script as described in the [main study](README.md#repeat), saving to taps2. The integer offset is now in the live shader. Use native-ocean.cjs for cont2. Verify the exact compiled fragment change. The integer.cjs WebGPU wrapper applies the same integer-cell change to surface.cjs.

```powershell
node "$lab/continuous.cjs" --check-only "$gl/native2/12.frag" "$gl/cont2/12.frag"
$env:SURFACE_FILE = "$lab/coords.cjs"
foreach ($case in "fused", "inverse") {
  $env:SURF_COORDS = $case
  $label = "uv$case"
  node $hostFile $stem "$stem-shore-fill/native2" 2 "$check/${label}2" normal
  python -B "$lab/score.py" $stem $label 2
}
node "$lab/coords.cjs" $check
```

To reproduce the rejected controls set SURFACE_FILE to variants.cjs and WAVE_VARIANT to each letter A through J, then use the same run and score commands with labels varA through varJ. Run `node controls.cjs <check-folder>` from the site root using the path to the archived script. A and B missed their source anchors. Their hashes identify them as unchanged repeats. C changed vertex blending, D the ramp, E derivative quality, F and G combined arithmetic changes, H and I split the fractional and cell coordinates, and J shifted the cell after flooring. Controls and candidate outputs are separate. No failed control is counted as a pass.

For the paired trial, use the same integer-cell shift in the GPU noise shader and the reference captures. The fused sample centers are retained. The proposed ramp uses explicit single-precision division for the reciprocal of 2.2. In binary32 the direct reciprocal is about 0.45454544. Dividing abstract floating-point constants and then rounding gives 0.45454547. Subtracting the rounded endpoints before the division gives 0.45454550.

```powershell
$env:OCEAN_REFERENCE = "cont"
$env:SURF_INTEGER = "1"
$env:SURFACE_FILE = "$lab/ramp.cjs"
foreach ($n in 2, 3) {
  node "$lab/continuous.cjs" --check-only "$gl/native$n/12.frag" "$gl/cont$n/12.frag"
  node "$lab/check-surface.cjs" $stem $n
  node $hostFile $stem "$stem-shore-fill/native$n" $n "$check/ramp$n" normal
  python -B "$lab/score.py" $stem ramp $n
}
```
