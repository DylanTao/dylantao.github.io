# A thin film on the beach

The cliffs cast small shadows on the pale beach. Near the water, a much darker strip follows the wave that has just passed. The earlier [visibility test](../2026-12-30-waterline/README.md) could tell which surface won at each pixel. This comparison also asks how much light reached the camera.

![Paired crops of the same sunlit beach. WebGL at left and WebGPU at right, with non-beach pixels masked in dark blue.](sand.webp)

The two rows show the third and fourth views at 1080p. The site and trial each shaded both sand meshes. The dark blue matte covers everything else. For display, both columns use the same sRGB conversion. All measurements use the original linear values before clipping, haze or tone mapping.

## What matched

The [reference](native-beach.cjs) reads the site's WebGL colour in a separate attachment. Its 22 shared inputs and depth and ownership files match the earlier run at each size. The [WebGPU material](beach.cjs) uses the camera and lights from the [flight](../2026-12-30-flight/README.md) and the [sand and shoreline equations](../2026-12-29-beach-wgsl/). The capture supplies model attributes, lighting parameters and shoreline data. The WebGPU render receives no reference images.

Each of the five distinct poses at each size tested every visible sand pixel. We also repeated the opening pose to check stability. The [results](results.json) retain all twelve frames. These counts omit the repeats.

| Frame size  | Dry sand | Wet sand | Largest absolute RGB error | Above 1/1024 |
| ----------- | -------: | -------: | -------------------------: | -----------: |
| 1280 × 720  |  258,220 |   69,481 |                 0.00001938 |            0 |
| 1920 × 1080 |  581,067 |  156,339 |                 0.00006000 |            0 |

All depth and surface IDs matched. Every pixel outside the sand was bit-identical to the [horizon trial](../2026-12-30-horizon/README.md). A fresh 720p replay from the archive also matched all 18 WebGPU colour, depth and ID files.

## What the last wave leaves behind

![Two narrow views across the waterline. The first column has shoreline wetting off and the second has it on. The third marks where the change is visible along the water.](swash.webp)

In the [control](control.json), the waves, shadows and underlying sand stayed fixed. We disabled only the effect of the water washing across the sand. Left to right, the strips show it off, on and the difference between those two renders. Teal marks a change over 1/1024 in any linear channel. Orange marks a change over 0.1. The two rows show views 1 and 4 at 720p.

Across all five distinct 720p frames this switch changed 10,260 dry and 23,921 wet samples above the limit. Comparing the disabled version directly with WebGL put one additional wet sample over the limit. No pixel outside the beach changed.

## Cost and limits

The dry and wet draws now follow the final cliff draw in the same pass. They add 448,692 bytes of geometry and 1,632 bytes of uniforms. They share 27,956 bytes of textures with the water and reuse the light buffers. Compared with the stand-in sand pass, that adds 228,952 bytes after counting shared resources once. These are tracked buffer and texture sizes on one RTX 3080 Ti in Chromium on Windows with D3D11. Frame time and driver allocations remain unmeasured.

Ocean colour is still missing. The [coverage check](coverage.csv) counts 1,214,226 water samples across the ten distinct frames. Unprojecting their depths and sampling the frozen surf data places about 91% in the swash band. This estimate helps choose what to test first. Keep every pixel in the eventual comparison, including the 10,602 samples in mixed 2 × 2 blocks. Check normals and roughness near shore, carry the true eye and wind origin and refresh the reflection after each camera move. A direct call to render a moved camera skips the controller's reflection update.

## Repeat

From the site root, use Python with NumPy and Pillow. To check saved results alone, run the first three lines. For new captures, start with the [horizon setup](../2026-12-30-horizon/README.md#repeat), including both original `travel` runs. Use its absolute `$stem` outside the checkout, the same local preview on port 8080, Node 24 and hardware Chromium. Use fresh output folders.

```powershell
$p = "artwork/concepts/coastal-home/2026-12-30-beach"
python -B "$p/score.py"
python -B "$p/control.py"
$x = "$stem-beach-gl"
$b = "$stem-beach-check"
New-Item -ItemType Directory -Path $x,$b
foreach ($n in 2,3) {
  $env:CLIFF_WIDTH = 640*$n
  node "$p/native-beach.cjs" "$x/native$n" "$stem-stone-set/light.cjs" "$stem-flight/native$n" "$stem-shore-fill/native$n"
  node "$p/check-beach.cjs" $stem $n
  node "$p/host.cjs" $stem "$stem-shore-fill/native$n" $n "$b/trial$n"
}
Remove-Item Env:CLIFF_WIDTH
node "$p/host.cjs" $stem "$stem-shore-fill/native2" 2 "$b/control2" --no-swash
python -B "$p/score.py" $stem trial
python -B "$p/control.py" $stem trial control
python -B "$p/plate.py" $stem trial
python -B "$p/plate.py" $stem trial control
python -B "$p/audit.py" "$stem-shore-fill"
```
