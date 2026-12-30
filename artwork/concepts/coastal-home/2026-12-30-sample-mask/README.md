# Resolving the shelf one sample at a time

The [previous shelf test](../2026-12-30-emission/README.md) missed 49 pixels. Rebuilding the opaque background with the original four samples recovered every pixel exactly. The combined background passed the 1/1024 linear bound at all 230,400 pixels, peaking at 0.0001221. Across 1,718 foreground glass values the maximum was 0.0001798. Switching off emission changed 205 values above threshold. All 1,040 scoped inputs passed.

The [first calibration](calibration.json) rejected nested masks. The middle differences retained two quadrants. [Boolean intersections](boolean.json) isolated each quadrant across 640 × 360, in both wipe orders at two brightness settings and both floating formats. We repeated the unchanged shelf-off scene and zeroed the other samples before resolve. Multiplying the remaining quarter by four recovered each sample.

[Diagnostics](metrics.csv) reject nearest half conversion and a simple CPU average. Truncating each 32-bit component toward zero matched all 921,600 stored sample vectors. The native four-sample hardware resolve then reproduced the unlit image exactly. After the independently rasterized WGSL visibility mask gated the fixture’s actual emission before storage, the lit image and repeated draw also matched exactly. The original lit frame is used only for comparison. The earlier WGSL pipeline supplies the rear and front transmission. WebGL still supplies non-emissive substrate lighting and the actual hardware resolve. This is one NVIDIA ANGLE diagnostic, with no performance claim.

## Reproduce

Use the earlier shelf experiment environment, including WORK as a fresh external directory and OUT beneath it. Set EMISSION to the absolute path of that archive and REAR to 1. From the repository root with port 8080 running, use this folder as CODE.

```powershell
node "$env:CODE/calibrate.cjs" # rejected nested-mask control
node "$env:CODE/calibrate.cjs" --boolean
node "$env:CODE/prepare.cjs"
node "$env:WORK/sample.cjs"
$p="$env:OUT/captures"
python "$env:STABLE/report.py" $p
node "$env:CODE/coverage.cjs" $p
node "$env:CODE/resolve.cjs" $p
node "$env:EMISSION/draw.cjs" $p --texture
node "$env:EMISSION/draw.cjs" $p --rear
node "$env:CODE/full.cjs" $p
python "$env:CODE/measure.py" $p
```

Stop if either format fails Boolean calibration or if the unlit or repeat controls differ.
