# Honey ash and the shelf diffuser

The expanded draw passes **246 of 259 complete pixels** at 1/1024 with the shelf both off and on. The previous [64 diffuser-only pixels](../2026-12-30-shelf-hardware/README.md) still match exactly. Of 182 newly complete pixels, eight differ with the lamp off and seven with it on. Peak error reaches the limit exactly. Lamp response peaks at 1/4096.

**Keep the sample-level failure open.** Two of 367 unlit wood samples miss the bound before storage, peaking at 0.0015732. Both are at a single pixel in the offscreen texture. The half-storage model leaves two misses at 0.001953125. Explicit coarse derivatives reproduce the default result. Fine derivatives miss 64 wood samples and seven lit pixels. All three [comparisons](score.csv) use the same captured frame and geometry. No reference radiance enters the material calculation. To isolate the remaining discrepancy, compare the native and WGSL surface point, height derivatives, perturbed normal and direct line term on the same draw before touching precision or filtering.

## What was captured

The source checkout was **3ee7021373cbcb5ca8e6ab52643b1838450a5c77**, with lighting cache signature **288aec2c7321d07c6c01005e96c780ce9310d28da2dda973068bfcd5dd571baf**. Use this revision to regenerate the whole capture. Retain its decoded positions and indices, including the original avatar, when comparing offline. A subsequent shirt export is a distinct capture. [Evidence](evidence.json) pins the actual stream hashes, texture hashes, active shader hashes, draw indices and repeat outputs.

The GLB source for both draws is `assets/models/home/detail-stair-hall.glb`. Mesh 11 contributes 1,288 wood triangles, mesh 21 contributes twelve diffuser triangles. The [earlier geometry audit](../2026-12-30-shelf-wood/README.md) identifies the wood buffers. This run used draws 27 and 76. Shader and binding capture verified the three active wood attributes. COLOR_0 was normalized white. COLOR_1 was inactive. The wood had roughness 0.48 and environment intensity 1 in the bound program. Both materials shared the lighting uniforms. The replay uses real normals, the derivative grain and bump functions, the existing two-probe reconstruction and captured environment and shadow textures.

The 13 remaining pixels contain unrelated materials. One brushed-brass draw could raise the ceiling to **252/259**. It is Cube690, mesh 2 in `assets/models/home/home-shell.glb`, with 12 sample slots in six pixels. Two bronze draws could then reach 258. One linen pixel remains. These are coverage bounds only. Lighting outside the tested strip is incomplete. No frame-time or full glass claim follows.

## Reproduce

Run `python verify.py` to check the archived evidence without a GPU. For a fresh run, use the [shelf capture environment](../2026-12-30-shelf-sky/README.md) at the specified revision with fresh external WORK and OUT directories, the previous local preview and the same 640 × 360 offscreen crop. Keep REAR=1. Run the following at the site root. CODE points to this archive. The generated scripts were checked for byte equality against the assembled experiment.

```powershell
$root=(Resolve-Path artwork/concepts/coastal-home).Path
$env:SKY="$root/2026-12-30-shelf-sky"
$env:PROBE="$root/2026-12-30-shelf-probes"
$env:SURFACE="$root/2026-12-30-shelf-surface"
$env:HW="$root/2026-12-30-shelf-hardware"
$env:PREVIOUS="$root/2026-12-30-sample-mask"
$env:EMISSION="$root/2026-12-30-emission"
$code="$root/2026-12-30-shelf-ash"
$run=$env:WORK
$res=(New-Item -ItemType Directory -Path "$run/results").FullName
node "$env:PREVIOUS/calibrate.cjs" --boolean
node "$code/build.cjs"
node "$run/ash.cjs"
$p="$env:OUT/captures"
python "$env:STABLE/report.py" $p
node "$env:SURFACE/ids.cjs" $p
node "$env:PROBE/probe.mjs" $p "$run/probes.json"
node "$code/prepare.cjs"
node "$run/emit.cjs" $p
node "$env:HW/build.cjs" $p "$run/line.cjs" "$run/probes.json" $res
node "$code/adapt.cjs" $p $res
node "$run/variants.cjs" $res
foreach($mode in @("results","Fine","Coarse")) {
    if ($mode -ne "results") { node "$code/variants.cjs" $res $run $mode }
    node "$run/$mode/independent.cjs" $p "$run/$mode"
    node "$run/$mode/samples.cjs" $p "$run/$mode"
}
python "$code/measure.py" $p $run --strict
```

The final check writes the diagnostics and exits with the retained wood failure. The 205 affected glass values describe the native input sensitivity check. This test stops at the opaque substrate.
