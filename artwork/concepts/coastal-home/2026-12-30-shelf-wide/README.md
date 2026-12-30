# Full terrace lighting inputs

![Before the stone passes. Dark blue marks missing pixels, including the terrace below the rail.](clip.png)

![The complete terrace and library floor in the wider test. The bird and sections of the wall still have no material here.](wide.png)

The two images use [the same display transform](view.cjs). Pass a replay folder containing `rigged/shader-lit.bin` and an output PNG path to the script. Dark blue marks pixels with at least one missing sample. The images use the native captures from the two runs described below.

**All 15 supported draws pass** on one camera position before glass. The extra 64 columns add 128 KiB of packed directional shadow depth. This brings 61,165 additional sample slots and 15,197 complete pixels into the comparison.

The 921,600 draw IDs agree with the fresh native frame. All 811,908 supported color samples pass the 1/1024 linear-channel limit before and after storage. All 201,589 complete pixels pass both lamp states. Peak errors are 0.00007579 before storage, 0.00024414 after it and 0.00024414 per resolved pixel. The [preflight](preflight.json) covers every camera-clipped triangle, all 16 shadow taps and an additional texel of margin. No within-draw sample exclusions remain for these materials. Unsupported geometry continues to occlude the view.

## Reference checks

The new (1152, 1280, 896, 512) shadow rectangle contains the previous one byte-for-byte. The camera, exposure settings supplied to the experiment, material uniforms, prefiltered sky and three-second animation time match. All 253 geometry and draw-state hashes match after accounting for order. Loading order changes 3,418 numerical sample IDs between captures. Mapping by full draw-state hash gives zero ownership changes. The actual WebGPU test uses the fresh IDs directly.

The controller hash and the indirect light coefficients differ. Twelve pixels in each native opaque image changed by up to 0.00003052 versus the prior run. Both native opaque light states repeat exactly within this run. The replay uses the new draw order, poses, coefficients, light inputs and references. The earlier experiment supplies fixed shader scaffolding and comparison controls. See [overlap](overlap.json) and [per-material scores](late.json). These results do not establish performance, glass or moving-camera parity.

## Reproduce

Run `python verify.py` for internal consistency. EDGE points to the wider shelf-room-edge raw folder, SKY to shelf-sky-rock, ROCK to shelf-rock, ROOM to shelf-room and CLIP to shelf-clip. Each has a study subfolder. CODE is here. Begin in a fresh external directory with the corresponding local scene already served on port 8080. Use the previous rig replay settings, Playwright Chromium with NVIDIA ANGLE, Node, Python and NumPy. The shader archive OLD contains mip.wgsl.

```powershell
$env:NODE_PATH="$repo/node_modules"
$env:OLD="$old"
node "$code/wider.cjs" $edge capture
$capture=(Resolve-Path capture).Path
$env:OUT="$capture/trial/measurement"
Push-Location $repo
try { node "$capture/cross-check.cjs" } finally { Pop-Location }
python "$code/compare.py" $edge capture
node "$sky/study/patch.cjs" "$rock/study" .
node "$code/full.cjs"
node prepare.cjs $capture $room work
node work/assets.cjs $repo $capture work
node work/build.cjs $capture work/expanded expanded
python work/preflight.py $capture work
node work/build.cjs $capture work/supported supported
node work/supported/variants.cjs work/supported
node "$clip/study/rig.mjs" $repo $capture work
node "$clip/study/attach.cjs" work work
node extra.cjs work/rigged
node "$sky/study/late.cjs" work late
foreach($k in @("identity","coverage","independent","samples")){
    node "late/rigged/$k.cjs" "$capture/trial/measurement/captures" late/rigged
}
python "$code/score.py" capture late $edge --strict
```

For offline replay use the saved capture directory and start at compare.py. For a fresh capture with changed provenance, use --record with a copy of both Python scripts. This still checks geometry, native repeatability, full ownership, support and color. The original archive must remain separate.
