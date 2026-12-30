# How two bottles pick up the ocean

The [earlier experiment](../2026-12-30-shore-glass/README.md) found two pixels where the reflection reaches beyond the water. Both bottles have zero material thickness. At that distance their tiny projected triangles drive the shader’s surface roughness to 1. Their calculated mip level is 9.32, which clamps to the last, 1 × 1 texel in a 640 × 360 image. That single filtered texel carries light from across the view. Neither camera ray travels through a finite volume of glass here.

## Test

I collected the physical inputs immediately before the shader combines transmission with diffuse light. The [WebGPU shader](glass.wgsl) uses seven vectors per sample. They contain world position, normal, view direction, roughness, index of refraction, scale, thickness, absorption and material colours. The shader traces the exit ray, projects it into the camera, chooses the filter levels, samples bicubically, then applies absorption and the environment BRDF. The reference colour and image coordinates are excluded from its input.

I checked the result with both the renderer’s own filtered levels and a [WebGPU mip generator](mip.wgsl) that reads just the multisample-resolved linear background. The render target comes from WebGL, including any back faces that Three puts there. This recovers transmitted colour at the sampled surface. Visibility, opaque geometry, multisample resolve, lighting, final composition and postprocessing still require the original renderer. Nothing here measures frame time.

[The two shore views](shore.csv) preserve the previous poses and water times. Of 17 transmitting objects at the crossing, two contributed one captured sample each. None of the 14 in the closer view produced a sample. With the [two bottle rays](rays.csv), the largest error over the original input, reflection-removed control and their difference was 3.73 × 10⁻⁹ using the supplied mips, or 0.00002764 with independent mips. Both full-frame water controls passed the earlier 1/1024 linear-colour and exact-depth gates. Those full-frame checks use WebGL glass.

## The close-up exposed a bad probe

Two fragments at maximum blur say little about the filter. I repeated the first camera with a 24× off-axis crop around the bar. This additional view uses the native background twice as a repeat control. The glass sees a different projection and a different image pyramid, so the crop is a separate test of the sampling code.

![The same bar glass samples with global instrumentation and a main-pass probe. The failing orange samples mostly cover the two bottles and adjacent glassware.](crop.png)

The [first comparison](pilot.csv) missed 1,557 of 1,718 values. Even Three’s original [GLSL in isolation](isolated.cjs) disagreed with the in-scene probe by up to 0.04189. The shader in Three r164 also runs while its own background is being prepared. In particular a double-sided material can draw back faces into that target. My diagnostic had been active in that pass too.

I disabled the probe outside the main draw and repeated both methods in one capture. Switching the global probe back on changed levels 0 through 7 for all three contributing objects and reproduced the same 1,557 failures. Restricting it to the main draw kept all 270 checked input levels for the three sampled objects byte-identical. The live and isolated GLSL now agreed exactly.

| Captured material | Samples | Largest error with supplied levels | With WebGPU levels |
| ----------------- | ------: | ---------------------------------: | -----------------: |
| Amber bottle      |     305 |                        0.000000127 |         0.00002764 |
| Olive bottle      |     244 |                        0.000000004 |         0.00000851 |
| Bar glassware     |   1,169 |                         0.00002201 |         0.00017700 |

All [sampled colours](crop.csv) pass the unchanged 1/1024 maximum absolute linear-channel error bound. The glassware has 8 mm of shader thickness. The raw records use the shared material name `coffee hopper glass` for [the pieces on the bar shelf](../../../../bin/coastal_arrival_stair_hall.py#L1646-L1654). The test records one visible value per object and pixel. This does not resolve multiple overlapping panes within a single draw.

**The stronger stability check remains open.** Six of 310 scoped level comparisons differed. The two initial visibility checks found no samples but changed levels 0–2. No colour record comes from either. The other empty checks and every check associated with a recorded sample matched. [The log](frames.json) retains those failed checks. Rerun with two extra unchanged reference frames before probing to test for warm-up, recording all levels from the first frame. The original two views predate the per-probe audit. Their isolated GLSL replay matched both measured bottle colours exactly.

**Follow-up.** The [repeat with two capture orders](../2026-12-30-transmission-repeat/README.md) tracked the input from the first neutral draw. The settled reference passed all 970 checks. The first run here still fails its stricter check and remains available for comparison.

## Reproduce

Run `python verify.py` to check the archived controls and colour gates. Run `python verify.py --strict` to require input stability even for empty probes. It fails on the six differences above. The original trial on this RTX 3080 Ti used local Chromium, Three r164, Playwright, Node, NumPy and Matplotlib. Start with the [same local site and camera setup](../2026-12-30-shore-glass/README.md), with the source served on port 8080. From the site root use a fresh external folder.

```powershell
$env:NODE_PATH=(Resolve-Path node_modules).Path
$env:BASE=(Resolve-Path artwork/concepts/coastal-home/2026-12-30-shore-glass).Path
$env:SHORE=(Resolve-Path artwork/concepts/coastal-home/2026-12-30-joined-shore).Path
$env:WORK=(New-Item -ItemType Directory -Path (Join-Path $env:TEMP ("glass-"+[guid]::NewGuid()))).FullName
$code=(Resolve-Path artwork/concepts/coastal-home/2026-12-30-transmission).Path
foreach($run in "shore","pilot","crop") {
  $env:CHECK_PROBE=if($run -eq "crop"){"1"}else{"0"}
  $env:OUT="$env:WORK/$run"
  node "$code/prepare.cjs"
  if($run -eq "shore") {
    node "$env:WORK/record.cjs"
  } else {
    node "$code/crop.cjs"
    node "$env:WORK/crop.cjs"
  }
  node "$code/replay.cjs" "$env:OUT/captures"
  node "$code/isolated.cjs" "$env:OUT/captures"
  python "$code/measure.py" "$env:OUT/captures"
}
python "$code/plot.py" "$env:WORK/crop/captures"
python "$code/pack.py" "$env:WORK/shore/captures" "$env:WORK/pilot/captures" "$env:WORK/crop/captures" "$env:WORK/report"
python "$code/verify.py" "$env:WORK/report"
```
