# The limestone at the edge of the steps

The [eight sandstone draws](../2026-12-30-sun-source/README.md) left out three smaller surfaces in the same meshes. The new pass includes both chalk limestone finishes and the warm cut stone. It adds 337 triangles for a total of 208,103. The scene uses the mesh indices submitted after trimming. The original GLB alone includes faces that do not appear in the visitor's view.

## From the water

| Surface             | Pixels at 720p by pose | Pixels at 1080p by pose  |  Total |
| ------------------- | ---------------------- | ------------------------ | -----: |
| Mainland limestone  | 551 · 555 · 548        | 1,243 · 1,243 · 1,240    |  5,380 |
| Warm cut stone      | 7,843 · 7,869 · 7,883  | 17,633 · 17,676 · 17,715 | 76,619 |
| Thin limestone edge | 6 · 4 · 5              | 10 · 10 · 12             |     47 |

The new surfaces sit in front of the sandstone in 82,046 samples. The outer silhouette is unchanged. All 11 draws passed the original color, normal, roughness, depth and ownership checks. The same five independent lighting maps feed the haze and display passes. Of 7,179,061 covered pixels in the six distinct views, 41,995 differed by one display step. None differed by more. The largest error in the change between frames was two steps. Repeating the last pose gave identical output in each renderer.

The material checks allow only the two lime finishes with normal trowel strength and plain cut stone. A board pattern, listening terrace paving or a second level of plaster finish must be tested separately. Other scenery is absent from these images. This test cannot establish browser frame time or the appearance of a complete walk through the house.

## Is the edge actually visible?

![Two views of the landing. WebGL and WebGPU agree in each. The first shows no edge. The lower camera view exposes the small limestone strip marked in mint.](edge.webp)

The first angle passed its lighting comparison with zero visible samples of the edge. Two other proposed eyes were lifted by the site's ground clearance and failed the pose check. From the ridge, the camera held its requested pose and the exposed edge covered 212 pixels. The two renderers agreed on coverage. The largest linear channel difference on that strip was 0.000000045. Using the unweathered surface color in the control caused 210 of those pixels to miss the 1/1024 limit.

These two extra stills isolate the material with native lighting maps. They precede haze and the final site display. [The plate](plate.py) converts the linear samples to sRGB with a black background and marks the edge within two source pixels so it survives resizing. The reported counts use the unexpanded surface IDs. [The checks](verify.py) require zero samples at the first angle and over 100 on the ridge.

## Reproduce

Use the repository root with the [prior study](../2026-12-30-sun-source/README.md) completed in `$work`. The prior native geometry and the new pass must come from the same scene revision. Use `$out` for a fresh absolute directory outside the checkout. [The generator](expand.cjs) reuses the previous captures' instrumentation, [adds the materials](more-stone.cjs), and requires all 11 draws in the offshore views. Haze and display accept IDs 0 through 11. All error limits are unchanged.

Two independent captures initially disagreed on the last decimal places of the camera location. The revised procedure uses one camera capture per size. [The split](split.cjs) gives the geometry runner only the mesh and surface data and the native reference fields for scoring. Lighting still uses the independently rebuilt maps. This removes the second browser capture and retains exact checks on the view, depth and surface inputs.

```powershell
$p = "artwork/concepts/coastal-home/2026-12-30"
$c = "$p-stone-set"
node "$c/check.cjs"
node "$c/expand.cjs" $out
foreach ($n in 2, 3) {
  $env:CLIFF_WIDTH = if ($n -eq 2) { "1280" } else { "1920" }
  node "$out/light.cjs" "$out/light$n" --capture
  node "$c/split.cjs" "$out/light$n" "$out/geom$n"
  node "$p-sun-source/join.cjs" "$out/light$n" "$work/shadow$n" "$work/depth$n" "$work/sky" "$work/probes" "$out/geom$n" "$out/join$n"
  node "$out/fields.cjs" "$out/geom$n" --replay
  node "$out/light.cjs" "$out/join$n" --replay
  $env:CLIFF_LIGHT = "$out/join$n"
  node "$out/air-cliff.mjs" "$out/geom$n" "$out/air$n"
  node "$p-air-cliff/motion.mjs" "$out/air$n"
  Remove-Item Env:CLIFF_LIGHT
  node "$out/display.cjs" "$out/run${n}b" "$out/air$n"
}
Remove-Item Env:CLIFF_WIDTH
node "$c/expand.cjs" "$out/first" --occluded
node "$out/first/detail.cjs" "$out/detail" --pilot
node "$out/detail.cjs" "$out/ridge" --pilot
python "$c/verify.py" --measure $out "$out/result.json"
python "$c/plate.py" $out "$out/edge.webp"
```

Without the raw captures, run `python artwork/concepts/coastal-home/2026-12-30-stone-set/verify.py --check artwork/concepts/coastal-home/2026-12-30-stone-set/measurements.json` to check the [retained measurements](measurements.json) against their upstream hashes.
