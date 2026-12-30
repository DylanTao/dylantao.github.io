# All six materials behind the shelf

**259 of 259 affected pixels** meet the 1/1024 linear bound after hardware resolve, both lit and dark. Eight dark pixels and seven lit pixels differ, with a maximum exactly at the bound. Lamp response differs by at most 1/4096. **Two of the 1,036 individual samples still fail.** The strict test remains red. This comparison covers a single strip in one 640 × 360 offscreen scene. It does not establish a replacement for the full background, refracted glass or a performance improvement.

The six draws cover 638 opal, 367 ash, 12 brass, 4 bronze rail, 12 bronze door and 3 linen samples. [Metrics](metrics.csv) retain both the initial replay (`results`) and the fabric model (`sheen`). The bronze draws passed on the first try. Without fabric sheen, three linen samples missed by 0.005296 and one resolved pixel missed by 0.003906. Adding the active shader’s Charlie distribution, Neubelt visibility, indirect sheen and energy compensation reduced the linen peak to 1.86e-9. The seven newly covered pixels now match exactly in both states. Every other replay sample was unchanged.

The [stream hashes](evidence.json) pin the draw inputs, lighting maps, native buffers and outputs. The active transform, material, vertex colors and three probe textures were captured on the native draw. Rays through the [rail](rail-bounds.json), [door](door-bounds.json) and [linen](cloth-bounds.json) validate region, fixture and shadow support at these sample locations. WebGPU uses installed light data and geometry, never the measured output colors. Existing controls include 104 scoped checks and restored mip chains. The original geometry and capture context are documented in the [brass study](../2026-12-30-shelf-brass/README.md).

## Why two samples remain

The [diagnostic](wood.json) compared actual shader intermediates in both APIs. The full image, all four unrounded and four half-storage reference planes, and five opaque control images matched byte for byte across native runs. Draw numbers changed between builds. The audit matches the lamp and wood by identity and checks every sampled slot.

At both failing slots of one pixel, the position, pigment, height and both height derivatives match exactly. View normals differ by at most 5.96e-8. The direct line light differs by 0.042892. Multiplying the measured irradiance difference by the actual Lambertian factor explains the 0.0015732 radiance error to within 5.90e-8. This is an attribution check only. Line 17 is clipped by the shading plane. Its analytic denominator subtracts 41.84401 from 41.84877, leaving 0.0114% of the first term. That makes cancellation a plausible cause. The experiment does not identify a particular compiler instruction.

Five algebraic alternatives were tested across all samples. Tangent interpolation and normal normalization reproduced the original output, explicit division still missed twice, weighted interpolation missed four times and the local-coordinate integral missed 237 samples across the strip. Keep the existing comparison. A new two-sided integral would first need an independent high-precision reference and a separate experiment for both APIs.

## Reproduce

Run `python verify.py` for a CPU check of the preserved results. The native reference used a working preview at 5dda443cd8829fd40ba82ffaf746857b6aaf2180 with local scene changes. The diagnostic used b8e72f46ff06d31e7aea58220b2258ae234c7293. Check the input hashes and controls when recapturing. Both used the same lighting signature, 288aec2c7321d07c6c01005e96c780ce9310d28da2dda973068bfcd5dd571baf. The earlier brass study's 16-bit and 32-bit samples, opaque controls, projection, PMREM, probes and full image match the reference.

From the site root use the brass setup with a new external WORK and OUT, a running preview, and BRASS pointing to the shelf-brass archive. Use this folder for `$code`. The raw images are large and stay outside this compact archive.

```powershell
$run=$env:WORK
node "$env:PREVIOUS/calibrate.cjs" --boolean
node "$code/build.cjs"
node "$run/last.cjs"
$p="$env:OUT/captures"
python "$env:STABLE/report.py" $p
node "$env:SURFACE/ids.cjs" $p
node "$env:PROBE/probe.mjs" $p "$run/probes.json"
python "$code/scope.py" $p $run "$env:WOOD"
node "$code/prepare.cjs"
node "$run/emit.cjs" $p
foreach($mode in @("results","sheen")) {
    $res=(New-Item -ItemType Directory -Path "$run/$mode").FullName
    node "$run/base.cjs" $p "$run/line.cjs" "$run/probes.json" $res
    node "$env:ASH/adapt.cjs" $p $res
    node "$env:BRASS/adapt.cjs" $p $res
    node "$code/adapt.cjs" $p $res
    if($mode -eq "sheen"){node "$code/sheen.cjs" $p $res}
    node "$run/variants.cjs" $res
    node "$res/independent.cjs" $p $res
    node "$res/samples.cjs" $p $res
}
$env:OUT="$run/wood-derivatives"
node "$code/probe-wood.cjs"
node "$run/wood-check.cjs"
$q="$env:OUT/captures"
python "$env:STABLE/report.py" $q
node "$env:SURFACE/ids.cjs" $q
node "$code/probe-wg.cjs" "$run/sheen" "$run/diagnostics"
node "$run/diagnostics/probe.cjs" $p "$run/diagnostics"
foreach($m in @("tangent","blend","norm","divide","local")){
    node "$code/stable.cjs" "$run/sheen" "$run/$m" $m
    node "$run/$m/samples.cjs" $p "$run/$m"
}
python "$code/audit.py" $p $q $run
python "$code/score.py" $p $run --strict
```

The final command writes the score table and exits nonzero for the two sample failures. Rehydrating the raw inputs enables both scoring scripts without a browser.
