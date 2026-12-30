# Can the camera leave the recorded path?

![The cliff at the start, after a drag, after a wheel zoom and after the arrow key](orbit.webp)

The [first loop](../2026-12-30-coast-loop/README.md) had four recorded sets of camera data. This time the browser starts with one. Dragging, scrolling and using the arrow keys change the view. Home restores it. The dark matte shows the limits of the experiment. The eleven rock surfaces have daylight and shadows. The sea, visible sky and other foreground objects still need their own draws.

## One narrow opening

A new camera angle exposed a missing patch of light. Without the bath skylight, seven pixels at 720p and eighteen at 1080p missed the existing linear-light limit of 1/1024. The worst miss was 0.02233. All sixteen sun taps at each of the seven lower-resolution misses were in shadow. The [independent calculation](shaft.py) reconstructs the nearest triangle, integrates the opening over its visible hemisphere and applies the surface color and fog. It predicts the missing light [within 0.000040](shaft.json).

[The shader](well.cjs) now evaluates that opening where the scene does. It checks that the light, aperture, materials and region still agree with the anchor and refuses an active pool patch. The 3 pm sun and animation stay fixed. A moving source would require a new test.

## What passed

At both sizes, the camera followed 97 commands including its return to the start. Six separately scored views include five distinct poses and a repeat. [The checks](evidence.json) compare held-out WebGL matrices, materials and lighting separately from rendering. Only the initial view, scene data and camera controls reach the WebGPU renderer. Its shadow map is drawn once. No shadow texture comes from the reference. Camera and lighting updates write 8,768 bytes per frame.

| Check                                  |  1280 × 720 | 1920 × 1080 |
| -------------------------------------- | ----------: | ----------: |
| Wrong surface or coverage              |           0 |           0 |
| Largest depth difference               |           0 |           0 |
| Largest linear light difference        |    0.000232 |    0.000841 |
| Largest 8-bit channel difference       |           1 |           1 |
| Largest error in frame-to-frame change |           1 |           2 |
| Tracked GPU allocation in bytes        | 117,999,388 | 270,881,564 |

[The separate WebGL display pass](display.cjs) takes native light, depth and camera matrices through the existing postprocessing and restores surface coverage after bloom. The [display comparison](display.json) found 69,725 one-step differences across 14,976,000 pixels in the distinct views. The intended limits were one step for color and two for motion. Using a stale image failed every transition. The twelve browser screenshots matched their WebGPU output over the matte exactly. Keyboard focus is checked separately so its ring remains visible during interaction.

The archive rerun reproduced the 720p GPU output and [seven-pixel diagnosis](shaft.json). A single NVIDIA desktop and a small orbit around a fixed shadow fit tell us little about the cost of the whole scene. Keep WebGL on the site. Next compare displaced water against the rock, including which surface wins near shore. Leave a speed comparison until both paths draw the same view.

## Repeat

Use Node 24, Python with Pillow and NumPy, the site preview on port 8080, and hardware Chromium on D3D11. Run from the site root. `python artwork/concepts/coastal-home/2026-12-30-flight/proof.py` checks the archived measurements without raw captures.

For a fresh run, use a new absolute scratch prefix outside the site. Start with the [previous loop's raw inputs](../2026-12-30-coast-loop/README.md). Name its stone directory `$stem-stone-set`, its two shadow directories `$stem-sun-source/aligned` and `$stem-sun-source/large`, its sky `$stem-sun-sky/run6` and its probes `$stem-sun-probes/generated`. Keep the same build, lighting inputs and browser for all steps. The raw files are large and stay outside the site.

```powershell
$a = 'artwork/concepts/coastal-home/2026-12-30-flight'
$d = "$stem-flight"
New-Item -ItemType Directory -Path $d
foreach ($n in 2,3) {
  $env:CLIFF_WIDTH = 640 * $n
  node "$a/native.cjs" "$d/native$n" "$stem-stone-set/light.cjs"
  node "$a/run.cjs" $stem $d $n "$d/lamp$n" --without-shaft
  # The negative control must fail the light check.
  python "$a/score.py" "$d/native$n" "$d/lamp$n" "$d/lamp$n.json"
  node "$a/run.cjs" $stem $d $n "$d/fixed$n"
  python "$a/score.py" "$d/native$n" "$d/fixed$n" "$d/fixed$n.json"
}
node "$a/well-check.cjs" $d $stem --without-shaft
node "$a/run.cjs" $stem $d 2 "$d/layers2" --without-shaft --layers
python "$a/shaft.py" "$d/native2" "$d/lamp2" "$d/layers2"
python "$a/proof.py" $d
node "$a/display.cjs" $d "$stem-flight-display"
node "$a/display.cjs" $d "$stem-flight-display" --check
```
