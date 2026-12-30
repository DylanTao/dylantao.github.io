# The background moved before the glass test

The [first glass close-up](../2026-12-30-transmission/README.md) had six changed mip levels in two visibility checks. Both checks found no glass. I kept the same seven objects, camera and error limits and checked the whole input pyramid on every draw. All four objects with zero coverage went through the same procedure as the other three.

A short-lived change was already present in the background with extraction disabled. The timing varied. In [the immediate repeat](startup-inputs.csv) the first **three** objects differed at levels 0, 1 and 2. Reversing the order afterward left all ten levels unchanged. Drawing [16 neutral frames](short-inputs.csv) before taking the reference made the comparison worse. The reference itself moved. Its lowest level differed from the final frame at 92 pixels, with a peak linear difference of 0.00024414. The other two affected levels differed at 16 and 4 pixels.

I then fixed the preparation at 48 neutral renders with a three-second pause halfway through, holding the camera, wave time and animation callbacks. [The record](capture.json) includes each preparation frame. Between frames 21 and 23 counting from zero, two pixels in level zero changed without a probe. The following 24 frames and both reference captures matched the very first neutral input at every level. This isolates a transient during renderer warm-up. The trial does not identify the lower-level driver or shader mechanism.

## Result

[All 970 source checks](inputs.csv) passed byte for byte, including every empty visibility pass. The 97 draws covered a complete forward and reverse extraction and five additional checks per object, varying order, blend mode, write masks and the diagnostic channel. The two extractions produced identical records for 1,718 samples after restoring object order.

[Full-frame colour and depth](summary.csv) repeated exactly. All 1,718 values passed the previous 1/1024 linear-channel bound. The largest error was 0.00002201 with supplied levels and 0.00017700 with WebGPU building its own levels from the resolved WebGL background. As a positive control, enabling the old probe while the renderer built the background changed 24 of 30 input levels and reproduced all 1,557 earlier misses.

The ten recorded source hashes, initial full frames, final backgrounds and sampled glass fields matched across all three runs. The [immediate](startup-summary.csv) and [16-frame](short-summary.csv) failures remain in the archive. This settles the input check for this camera on this RTX 3080 Ti. The preparation delay is for measurement only. No visitor code, frame timing or rendering backend changed.

## Reproduce

Run `python verify.py` to check the archived data. A fresh test uses the [earlier capture prerequisites](../2026-12-30-transmission/README.md) on port 8080. Keep that build fixed across all three runs. Live reload is disabled inside the lab page. From the site root use a fresh external directory.

```powershell
$env:NODE_PATH=(Resolve-Path node_modules).Path
$env:BASE=(Resolve-Path artwork/concepts/coastal-home/2026-12-30-shore-glass).Path
$env:SHORE=(Resolve-Path artwork/concepts/coastal-home/2026-12-30-joined-shore).Path
$env:OLD=(Resolve-Path artwork/concepts/coastal-home/2026-12-30-transmission).Path
$env:WORK=(New-Item -ItemType Directory -Path (Join-Path $env:TEMP ("repeat-"+[guid]::NewGuid()))).FullName
$code=(Resolve-Path artwork/concepts/coastal-home/2026-12-30-transmission-repeat).Path
foreach($trial in 0,1,2) {
  $env:WARM="$trial"
  $env:OUT="$env:WORK/$trial"
  $data="$env:OUT/captures"
  node "$code/build.cjs"
  node "$env:WORK/ladder.cjs"
  python "$code/report.py" $data
  node "$env:OLD/replay.cjs" $data
  node "$env:OLD/isolated.cjs" $data
  python "$env:OLD/measure.py" $data
}
python "$code/pack.py" "$env:WORK/0/captures" "$env:WORK/1/captures" "$env:WORK/2/captures" "$env:WORK/report"
python "$code/verify.py" "$env:WORK/report"
```

A fresh run may warm up at a different rate. Inspect the recorded level changes if the exact check fails.
