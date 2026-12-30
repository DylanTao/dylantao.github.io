# Extending the shelf renderer into the room

Eleven opaque draws account for **153,905 complete pixels out of 230,400** in this view. Every one of their 618,889 emitted coverage samples met the original 1/1024 linear-channel bound, before and after half storage. The largest error in either resolved image was 0.00012207. **Two omitted samples still fail the strict ownership check.** The [handrail depth audit](depth/README.md) checks both against the original geometry. [Reversing the depth comparison](reverse/README.md) fixes those two samples at the cost of 930 others.

![Independent room geometry and lighting. Slate identifies incomplete or unsupported pixels.](room.png)

The display uses four times exposure, x / (1 + x) and sRGB encoding. It is the independently shaded opaque pass before glass. No photographed or reference color fills the slate regions.

## What changed

The [previous shelf shader](../2026-12-30-shelf-cross/README.md) assumed two contributing probes across the strip. Projecting that assumption across the full six draws missed 192,415 samples. The new renderer selects and blends from all 16 probe regions, including the transformed stair cage, and evaluates active lines and fixtures at each point. That left 63 rail discrepancies. Computing the shadow projection in the vertex shader, using the geometric normal before back-face correction and interpolating to the fragment, cleared all 63.

Six more [authored mesh candidates](sources.json) come from delivered GLBs. Their decoded position and index streams matched the corresponding captured draws byte for byte. Their normals, vertex colors, PBR parameters and the existing wood rule supply new material records. The expanded run returned a conspicuous 32,000 sentinel on 13,798 terrace brass samples beyond the recorded shadow crop. Those are missing inputs. A [geometric check](preflight.json) clips every triangle to the camera, bounds all 16 shadow taps and requires an extra texel of margin before admitting a complete draw. It excludes the entire terrace brass group. The next capture should extend the shadow rectangle left of x=1223.

An independent ID pass agrees with the earlier WebGPU ownership record. The native masks reveal two differences across 921,600 coverage slots. At sample 1 of pixels 160932 and 160934, the WebGPU depth pass puts the gull in front of the handrail. WebGL sees the handrail. Neither pixel is passed through as complete. A follow-up should compare the two posed gull triangles and native clip-space positions before changing depth arithmetic. The [score table](scores.csv) preserves the failed variants and this outstanding gate.

## Joining the glass

The new renderer supplies 151,989 pixels directly to the [optical replay](../2026-12-30-shelf-front/README.md). Incomplete coverage, unsupported surfaces and the 1,916 overlapping rear glass pixels still use the prior composite. The latter includes WebGL’s unlit surroundings. In both lamp states the full maps, the 1,718 foreground records and the optical response stay inside 1/1024. Suppressing rear transmission breaks 113 records. These results apply to this camera and masked composition. They establish neither full scene parity nor speed.

## Reproduce

Run `python verify.py` to verify the archive. With `--strict` the missing samples cause a nonzero exit. Use a fresh external folder, the same local dependencies and the raw shelf-cross, shelf-glass and shelf-front work folders as CROSS, GLASS and FRONT. CODE is this folder. REPO is the checkout with the pinned models. Use NODE_PATH, OLD and EMISSION from the glass setup. No live scene is needed.

```powershell
$p="$cross/trial/measurement/captures"
node "$code/assets.cjs" $repo $cross .
foreach($mode in @("base","vertex","expanded","supported")){
    if($mode -eq "supported"){python "$code/preflight.py" $cross .}
    node "$code/build.cjs" $cross $mode $mode
    node "$mode/variants.cjs" $mode
    node "$mode/independent.cjs" $p $mode
    node "$mode/samples.cjs" $p $mode
}
node supported/coverage.cjs $p supported
python "$code/compose.py" . $glass $front
$env:WORK=(Resolve-Path joined).Path
node "$glassCode/build.cjs"
node joined/front.cjs "$cross/opal/captures"
node "$code/preview.cjs" .
python "$code/score.py" $cross . $glass --strict
```

GLASSCODE points to the shelf-glass archive. The renderer consumes authored geometry, transforms, material inputs, probe lighting, the prefiltered sky and directional shadow depth. The opaque draw does not read the WebGL color buffers. The scorer uses them for validation.
