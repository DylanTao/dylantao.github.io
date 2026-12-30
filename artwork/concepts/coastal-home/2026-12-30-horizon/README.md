# Beyond the waterline

The moving camera can see past the cliffs. The first WebGPU version drew land at every expected pixel but put a few of the distant rocks at a different height. The visible differences were small enough to hide in a screenshot. They showed up when comparing the scene before tone mapping.

![Paired strips of the distant hills at four camera angles. WebGL on the left and WebGPU on the right.](horizon.webp)

The dark matte covers the 14 objects from the [waterline comparison](../2026-12-30-waterline/README.md). The two columns show the exposed background only, with the same sRGB conversion. The native sky pass ran separately. WebGPU rebuilt the terrain from the site models, rendered the dome at the back of the depth buffer and received no reference colours. Pose 4 was completely covered. Pose 6 repeated the opening frame.

## What changed

We compared the largest absolute difference across red, green and blue at each pixel, in linear light. The limit stayed at 1/1024. At 720p, fusing the multiplication and addition when advancing along each ray fixed 19 of the 20 misses. Doing the same for the terrain curvature and step size fixed the last one. The [diagnostic notes](SKY.md) trace the difference down to a terrain sample. The [two-resolution results](results.json) include the repeated pose.

| View        | Exposed samples | Over the limit before | After | Largest error after |
| ----------- | --------------: | --------------------: | ----: | ------------------: |
| 1280 × 720  |         290,990 |                    20 |     0 |    0.000049 or less |
| 1920 × 1080 |         654,676 |                    48 |     0 |    0.000049 or less |

Every depth value and surface ID from the waterline run survived. All exposed pixels here were distant land, so the comparison said little about an open sky.

## Look up

![The upward view and a close look at the moon in each renderer.](moon.webp)

We tilted the same cameras up by 1.05 radians, cleared the foreground and checked all 17,971,200 pixels, including the repeats. The [upward results](up.json) record a maximum error below 0.000604. Projecting the moon against all four sides of the frame puts it inside view 3 alone. All 747 and 1,678 samples inside its disc met the same limit. The sun stays out of view. The paired frames show the moon at 1080p, with a detail beside each.

This checks sky and terrain on one Windows RTX 3080 Ti with Chromium and D3D11. The sea and beach still use diagnostic colours in the visibility pass. Their shading, other scene objects, the solar disc and a comparison of full frame costs remain open. The site still uses WebGL.

A fresh 720p run from the archived scripts reproduced all 36 WebGPU buffers for both directions and all seven upward WebGL captures, including the camera setup frame, byte for byte.

## Repeat

Run `python -B "$z/score.py"` and `python -B "$z/up.py"` to check the saved results after assigning `$z` below. For new captures, follow the [waterline setup](../2026-12-30-waterline/README.md#repeat), with a fresh absolute prefix `$stem` outside the checkout. Keep the site on port 8080 and run from its root. Use Node 24, Playwright Chromium, NumPy and Pillow.

```powershell
$z = "artwork/concepts/coastal-home/2026-12-30-horizon"
$g = "$stem-visible-gl"
$t = "$stem-visible-check"
New-Item -ItemType Directory -Path $g,$t
foreach ($n in 2,3) {
  $env:CLIFF_WIDTH = 640*$n
  node "$z/native-sky.cjs" "$g/native$n" "$stem-stone-set/light.cjs" "$stem-flight/native$n"
  node "$z/up.cjs" "$g/up$n" "$stem-stone-set/light.cjs" "$stem-flight/native$n"
  $env:SKY_HOST_FILE = (Resolve-Path "$z/visible.mjs").Path
  node "$z/host.cjs" $stem "$stem-shore-fill/native$n" $n "$t/trial$n"
  $env:SKY_HOST_FILE = (Resolve-Path "$z/travel.mjs").Path
  $env:SKY_TRAVEL = "full"
  node "$z/host.cjs" $stem "$stem-shore-fill/native$n" $n "$t/travel$n"
  node "$z/host.cjs" $stem "$stem-shore-fill/native$n" $n "$t/up$n" --up
}
$env:SKY_TRAVEL = "point"
node "$z/host.cjs" $stem "$stem-shore-fill/native2" 2 "$t/point2"
Remove-Item Env:SKY_TRAVEL,Env:SKY_HOST_FILE,Env:CLIFF_WIDTH
python -B "$z/score.py" $stem travel
python -B "$z/up.py" $stem 2 3
python -B "$z/moon.py" $stem
```

For the 720p intermediate measurements in [SKY.md](SKY.md), reuse those inputs.

```powershell
$env:CLIFF_WIDTH = 1280
node "$z/probe-sky.cjs" "$g/probe2" "$stem-stone-set/light.cjs" "$g/native2"
$env:SKY_HOST_FILE = (Resolve-Path "$z/probe.mjs").Path
foreach ($tap in "ray","slopes","surface") {
  $env:SKY_TAP = $tap
  node "$z/host.cjs" $stem "$stem-shore-fill/native2" 2 ("$t/"+$tap+"2")
}
Remove-Item Env:SKY_TAP,Env:SKY_HOST_FILE,Env:CLIFF_WIDTH
node "$z/check-sky.mjs" "$g/native2" "$g/native3"
python -B "$z/comparison.py" "$g/native2" "$t/trial2" "$g/probe2" "$t/ray2" "$t/slopes2" "$t/surface2"
```
