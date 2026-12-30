# Two implementations of the clipped line light

The [GLSL](cross.glsl) and [WGSL](cross.wgsl) use the rationalized endpoint expression from the [independent integral check](../2026-12-30-shelf-quadrature/README.md). The two versions here ran in isolation. The [WebGL room](../2026-12-30-strip-light/README.md) subsequently adopted the calculation with a guard at contact. No reference radiance enters either shader.

All **1,036 samples** from six draws meet the original 1/1024 linear gate before half storage. The largest difference was 1.91e-6. All half-storage values agreed, as did all **259 pixels** after hardware resolve, the shelf lamp off and on, and the response. See the [score table](metrics.csv) and [input hashes](evidence.json). The two [earlier wood misses](../2026-12-30-shelf-last/README.md) are preserved on the earlier formula.

## Numerical controls

The measured positions, view normals and installation lights went through a separate 60-digit quadrature calculation. The table gives the largest error in the direct diffuse contribution after the pigment, reflectance and π factor.

| Surface       | Slots | GL peak | WG peak | Distance from line 17 |
| ------------- | ----: | ------: | ------: | --------------------: |
| Ash           |   367 | 3.07e-7 | 3.31e-7 |          15.0–51.9 mm |
| Opal diffuser |   638 | 2.18e-6 | 3.18e-6 |           9.0–22.8 mm |

Four additional hardware resolves used the numerical integral at the measured sample addresses. Each substituted only the chosen material’s line irradiance, with the other lighting and geometry left in WebGPU. The four tests use wood or opal and either API’s geometry diagnostics. Each matched both APIs at all 259 resolved pixels, both light states and repeats. A missing lookup returned a sentinel. [Control hashes](control.json) cover just this strip.

The second WebGL probe for opal preserved all 1,036 unrounded strip samples, all four half-storage planes and five opaque controls. Across the full unrounded sample planes 94 channels outside the strip differed by at most 3.73e-9. The full image had 23 channel differences, peak 1.50e-8. The comparison does not claim full-frame equality.

This one-camera test makes no timing claim. No sampled point was within a millimeter of the source. The zero-denominator guard prevents a singular operation but does not model a physical emitter radius. A shipping decision needs separate coverage near contact and in other rooms.

## Reproduce

Run `python verify.py` to check the saved results. For a fresh hardware run use the previous shelf-last setup, Node with Playwright, Python with NumPy and mpmath, a fresh external WORK and OUT, and the preview corresponding to bff2e80cc3c6c15ca2fd27a9af63e879dbc14ac8. Retain 640 × 360, 4× MSAA, Chromium with NVIDIA ANGLE D3D11. Set LAST and QUAD to the preceding shelf-last and shelf-quadrature archives. Set `$code` to this archive.

```powershell
$run=Split-Path $env:WORK
$res=(New-Item -ItemType Directory -Path "$run/results").FullName
# Use WORK = $run/trial, OUT = $run/trial/measurement.
node "$env:PREVIOUS/calibrate.cjs" --boolean
node "$env:LAST/build.cjs"
node "$env:LAST/probe-wood.cjs"
node "$code/adapt.cjs" gl "$env:WORK"
node "$env:WORK/cross-check.cjs"
$p="$env:OUT/captures"
python "$env:STABLE/report.py" $p
node "$env:SURFACE/ids.cjs" $p
node "$env:PROBE/probe.mjs" $p "$run/probes.json"
node "$env:LAST/prepare.cjs"
node "$env:WORK/emit.cjs" $p
node "$env:WORK/base.cjs" $p "$env:WORK/line.cjs" "$run/probes.json" $res
node "$env:ASH/adapt.cjs" $p $res
node "$env:BRASS/adapt.cjs" $p $res
node "$env:LAST/adapt.cjs" $p $res
node "$env:LAST/sheen.cjs" $p $res
node "$code/adapt.cjs" wg $res
node "$env:WORK/variants.cjs" $res
node "$env:LAST/probe-wg.cjs" $res "$run/diagnostics"
node "$res/independent.cjs" $p $res
node "$res/samples.cjs" $p $res
node "$run/diagnostics/probe.cjs" $p "$run/diagnostics"
python "$code/inputs.py" $run "$env:LAST" "$env:QUAD"
$env:OUT="$run/opal"
node "$code/opal.cjs"
node "$env:WORK/opal.cjs"
$q="$env:OUT/captures"
python "$env:STABLE/report.py" $q
node "$env:SURFACE/ids.cjs" $q
python "$code/opal.py" $run "$env:QUAD"
foreach($mode in @("GL","WG")){
    node "$code/hardware.cjs" $run $mode
    node "$run/quad$mode/angle.cjs" $p "$run/quad$mode"
    node "$code/hardware-opal.cjs" $run $mode
    node "$run/opal/quad$mode/angle.cjs" $p "$run/opal/quad$mode"
}
python "$code/score.py" $run "$env:LAST" "$env:QUAD"
```

The first shader-instrumentation harness still refers to its measured archive. The scoped numerical control is regenerated independently and never used as a fit for a pixel.
