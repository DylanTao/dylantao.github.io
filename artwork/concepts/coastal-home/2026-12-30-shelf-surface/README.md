# Which material sits under the shelf light?

At 640 × 360 the luminous strip covers 259 pixels. Only 64 contain the diffuser at all four sample positions. The [material census](materials.csv) found 638 diffuser samples, 367 honey ash, 12 brass, 16 bronze across the facade and lounge door, and three linen. Both APIs agree on all 1,036 sample identities on this strip. Outside it two of 920,564 disagree. WGSL placed a gull where the native tag pass saw wood. That draw uses skinning, which this static replay omits.

The WebGPU test used actual positions, normals, indices, camera, depth order, material albedo and the active fixture's line integral. Reference radiance was withheld until scoring. The direct integral alone missed all 64 full pixels at the 1/1024 linear bound with maximum RGB error 0.0996094. The equivalent local-frame integral did worse at 0.1464844. Adding the other two supported installation lines by independent CPU quadrature reduced the peak to 0.0443647. **All 64 still failed.** See [errors](errors.csv). The strip-only rows average the diffuser contribution over four slots with unrelated materials zeroed on both sides. Only the 64 full pixels allow direct comparison to the complete unlit native resolve.

The CPU control intersects the decoded box at standard D3D sample locations and evaluates each visible face at pixel center. All 638 rays intersected. Line 10 had zero contribution. Line 16 added up to 0.09509 red, with a 0.000003 maximum difference between 64 and 128 quadrature points. There were no supported installation point lights. Neither the alternative line integral nor sample rounding closes the gap. The GPU carries four samples as four channels per color via RGBA16F. This precision itself can exceed 1/1024 on bright values.

The next test can be small. The only probe volume reaching this box is region 10. Both y and z clamp to one everywhere, leaving just **probe indices 86 and 87** before visibility tests. Capture those two coefficient, position and moment records and test the indirect term separately in float32. Preserve the direct comparison and include specular, shadow and other standard material terms before claiming a complete replacement. This test covers one rear background. It makes no whole-frame or speed claim.

## Replay

Use the [emission](../2026-12-30-emission/README.md) environment and camera on the local server with fresh external WORK and OUT, REAR=1, and EMISSION pointing at that archive. Set PREVIOUS to [sample-mask](../2026-12-30-sample-mask/README.md)'s directory and CODE to this one. This run reused its passing Boolean calibration on the same RTX 3080 Ti and ANGLE D3D11 setup. Recalibrate on replay.

```powershell
node "$env:PREVIOUS/calibrate.cjs" --boolean
node "$env:CODE/capture.cjs"
node "$env:WORK/surface.cjs"
$p="$env:OUT/captures"
python "$env:STABLE/report.py" $p
node "$env:CODE/ids.cjs" $p
node "$env:CODE/math.cjs" $p
python -B "$env:CODE/score.py" $p --strict
```

The final command writes both CSVs and fails on the material error by design. The controls require restored depth and mips, half-storage agreement, stable dark and lit captures, repeated WGSL draws and all 104 scoped pass checks. Switching off the strip changed 205 of 1,718 glass values above threshold. This experiment stops before substituting an incorrect background into transmission.
