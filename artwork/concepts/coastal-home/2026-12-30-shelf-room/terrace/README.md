# Reaching the far end of the terrace

The brass at the foot of the stair crosses the old edge of the captured shadow map. The first attempt had no depth there. With an extra 64 columns of the same texture, the [room experiment](../README.md) gained 3,966 complete pixels.

![The new opaque draw before any glass. Slate marks pixels that still need other materials.](room.png)

## Compare within one frame

The terrace taps reach x = 1223. The original rectangle began at 1280. Reading 832 × 512 packed depth texels from (1216, 1280) costs 128 KiB more. The original 1,572,864 overlapping bytes, shadow matrix, biases and camera projection matched exactly. The list of objects differed. The wider run therefore regenerates the native reference, attributes, coverage and shading from the same fresh capture. It only reuses shader source and instrumentation. No reference pixels from the previous room fill the gaps.

The [scores](edge.json) cover twelve surfaces. All 635,714 emitted samples met the 1/1024 linear RGB limit before and after storage. The terrace supplied 16,825 samples with a largest error of 0.0000758. Both resolved states passed on 157,871 complete pixels out of 230,400. [Checking the footprint](preflight.json) found valid input for all twelve draws.

Two handrail samples are still missing, at slot 1 of pixels 160932 and 160934. The strict test remains red. The scene still uses WebGL. This run ends before the glass. The previous optical comparison cannot establish how the new frame looks through the panes.

## Reproduce

Use the raw shelf-cross and shelf-room scratch folders from the parent trial. Keep their original instrumentation and source scripts. Run from the repository root at `b521889ab0` with the development site at port 8080 and Playwright on the same NVIDIA ANGLE backend. Set CROSS and ROOM to those original scratch folders, RUN to a fresh directory outside the checkout and OLD to the transmission study containing `mip.wgsl`. The `compare` step checks reuse of the old frame and is expected to reject it here. The subsequent steps use the new reference alone.

```powershell
$code = "artwork/concepts/coastal-home/2026-12-30-shelf-room"
$env:NODE_PATH = (Resolve-Path node_modules).Path
python "$code/terrace/widen.py" prepare $cross $room $run
$env:OUT = "$run/trial/measurement"
node "$run/cross-check.cjs"
$p = "$env:OUT/captures"
python "$code/terrace/widen.py" compare "$cross/trial/measurement/captures" $p
New-Item -ItemType Directory "$run/results"
foreach ($name in @("final.wgsl","independent.cjs","samples.cjs")) {
  Copy-Item -LiteralPath "$cross/results/$name" -Destination "$run/results/$name"
}
Copy-Item -LiteralPath "$cross/trial/variants.cjs" -Destination "$run/trial/variants.cjs"
node "$code/assets.cjs" (Get-Location).Path $run $run
node "$run/build.cjs" $run "$run/expanded" expanded
python "$code/preflight.py" $run $run
node "$run/build.cjs" $run "$run/supported" supported
node "$run/supported/variants.cjs" "$run/supported"
foreach ($name in @("independent","samples","coverage")) {
  node "$run/supported/$name.cjs" $p "$run/supported"
}
node "$code/preview.cjs" $run
python "$code/terrace/score-edge.py" $run --strict
```
