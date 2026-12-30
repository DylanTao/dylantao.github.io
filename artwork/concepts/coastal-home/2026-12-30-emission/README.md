# How a strip of light reaches the glass

The shelf illuminates **205 of 1,718 glass samples** by more than 1/1024 in at least one scene-linear channel. I required 100 before testing the replacement. The shelf’s emission is now calculated in WebGPU, including its effect on the far sides of the glasses. Every measured foreground transmission colour and its response to the light passed. **49 direct background pixels still fail.**

## What the comparison isolates

I used the [settled bar crop](../2026-12-30-transmission-repeat/README.md) and changed only the emissive intensity of the actual under-shelf diffuser. Its surface, lights, shadows and depth stayed put. I saved the two backgrounds both before and after Three r164 draws the back faces of the glass. Camera, exposure and animation stayed fixed. All [1,040 source-level checks](inputs.csv) matched exactly, as did the full-frame, depth and repeated background controls.

The WebGPU draw uses the lamp’s decoded triangles, camera, material emission, fog and four-sample depth. The [capture](evidence.json) contains 253 submitted draws with 835,297 triangles. The reconstruction uses 250 depth-writing draws with 832,583 triangles. Three non-writing draws, including the atmosphere dome, contribute no depth. The renderer uses the meshes for occlusion, without rebuilding unrelated material colours.

[The first pass](radiance.wgsl) draws the emission alone. [The second](behind.wgsl) samples that light through the rear surfaces using their actual positions, normals, roughness derivatives, tint, index of refraction, thickness, absorption and transmission. At a fixed surface the transmitted RGB contribution is linear in incoming radiance. This makes it possible to add the computed contribution to the independently rendered shelf-off WebGL background. [The earlier WGSL filter and glass shader](../2026-12-30-transmission/README.md) regenerate the filtered levels and calculate the foreground transmission using the recorded surface inputs. Neither stage receives the reference shelf-on colours to construct its answer.

| Candidate                                                     | Glass samples above 1/1024 | Peak absolute error |
| ------------------------------------------------------------- | -------------------------: | ------------------: |
| Strip without occlusion                                       |                        178 |            0.007465 |
| Occluded, with framebuffer rows reversed after rasterization  |                        115 |            0.002873 |
| Correct sample orientation, without the rear optical response |                        114 |            0.002780 |
| Correct orientation and rear optical response                 |                          0 |            0.000180 |

The [measured change](metrics.csv) when switching emission off also passes, with a peak error of 0.000082. The actual glassware uses the material named “coffee hopper glass” with 8 mm of shader thickness. This crop contains bar glassware. The nominal thickness is a rendering parameter.

## Why the direct pixels still matter

Flipping rows after rasterization misplaced one of the four samples at 23 texels. Flipping clip-space Y and winding before sampling recovered every coverage count, checked separately against the change in each of the three channels. The check never feeds the renderer.

All 49 failures are on the 259 directly visible strip texels. Their peak error is 0.0078125. Every failed channel differs by one representable half-float step. [22 misses](coverage.csv) have all four samples covered. [Truncation](rounding.csv) gave 109 misses compared with 49 for rounding to nearest. Using full-precision emission times the independent coverage before rounding still leaves 43. Final rounding alone cannot explain the mismatch.

This implementation combines two quantities **after** multisample resolve. The native renderer shades and rounds individual samples first. A next comparison would need per-sample non-emissive material lighting before resolve. This is a component trial. It does not establish whole-background equivalence, postprocessing, frame cost or an independent WebGPU exterior.

## Reproduce

Run `python verify.py` to validate the recorded controls and the foreground comparison. `python verify.py --strict` also requires every background pixel to pass and reports the 49 misses. Use the same local site on port 8080, dependencies and camera as the previous experiment. From the site root, with an RTX-class NVIDIA adapter and Chromium, use a fresh external directory.

```powershell
$env:NODE_PATH=(Resolve-Path node_modules).Path
$env:BASE=(Resolve-Path artwork/concepts/coastal-home/2026-12-30-shore-glass).Path
$env:SHORE=(Resolve-Path artwork/concepts/coastal-home/2026-12-30-joined-shore).Path
$env:OLD=(Resolve-Path artwork/concepts/coastal-home/2026-12-30-transmission).Path
$env:STABLE=(Resolve-Path artwork/concepts/coastal-home/2026-12-30-transmission-repeat).Path
$env:WORK=(New-Item -ItemType Directory -Path (Join-Path $env:TEMP ("emission-"+[guid]::NewGuid()))).FullName
$env:OUT="$env:WORK/run"
$env:REAR='1'
$code=(Resolve-Path artwork/concepts/coastal-home/2026-12-30-emission).Path
$data="$env:OUT/captures"
node "$code/build.cjs"
node "$env:WORK/source.cjs"
python "$env:STABLE/report.py" $data
python "$code/check.py" $data
node "$code/draw.cjs" $data
node "$code/draw.cjs" $data --texture
node "$code/draw.cjs" $data --rear
node "$code/replay.cjs" $data
python "$code/score.py" $data
python "$code/rounding.py" $data
python "$code/verify.py" $data
```
