# The sky from below the kelp

At eight metres down, the lower edge of the sky used to look like rows of dark beads sliding across each other. Three straight waves kept meeting at the same spacing. Close to the surface the same waves drew almost straight horizontal bands.

![Before above and after below. One shallow view and two moments from eight metres down.](at-depth.webp)

The left column looks up from 78 cm down. The other two show the same view from eight metres, seven steps apart at 30 samples per second. The top row uses the previous underside fragment. The bottom row uses the revised one. Each tile has the same crop. The two visits share the camera, reef and sun.

## What changed

The first five bands now follow the bends of the wind ripples on the other side of the surface. Their slope scale is 0.333, close to the old 0.43 multiplied by the square root of three fifths. This keeps the extra bands from simply making rougher water. I use the change of phase across a pixel to fade a slope as it gets too fine to resolve. The missing tilt still broadens the transition between the sky and the reflected bed at the critical angle. Two finer bands contribute only to that spread. The result is an approximation. There is no additional draw or texture.

## Check the moving edge

For each width, take 15 samples from 3.62 seconds, 1/30 second apart, with the eye at x = −4, z = −67, depth 8 m, pitch 1 radian and field of view 63°. The measurement covers x 14–86% and y 49–79% of the embedded canvas capture. Brightness is a weighted sum of the 8-bit RGB channels. Subtract a Gaussian blur with a six-pixel standard deviation, apply a Hann window along each axis and compare the strongest Fourier bin with the sum of all bins. Average that share over the 15 frames. A smaller share means less of the local detail repeats at one frequency. Softening everything can lower it too, so keep the brightness and contrast alongside the score.

| Window width | Version  | Peak share | Mean brightness | Contrast (SD) | 99th percentile of absolute change per step |
| ------------ | -------- | ---------: | --------------: | ------------: | ------------------------------------------: |
| 390          | Previous |     2.740% |           65.12 |         20.93 |                                       26.13 |
| 390          | Revised  |     0.728% |           64.94 |         19.41 |                                       17.49 |
| 1440         | Previous |     1.779% |           62.97 |         20.53 |                                       25.88 |
| 1440         | Revised  |     0.263% |           62.67 |         19.47 |                                       20.49 |

The new edge is a little softer. An earlier version softened the narrow view further (SD 18.72) while leaving a stronger repeating pattern (0.794%). I kept the sharper of those two. The six underwater draws stayed in place at all seven camera stops. I also checked the shallows in the six alternate looks. Replaying the checked-in source reproduced all 54 narrow captures pixel for pixel.

## Cost on this PC

The water underside alone cost a little more in the embedded scene. These are GPU microseconds for one draw at 544 × 460 on a desktop RTX 3080 Ti through ANGLE D3D11. The [recording](bench.json) keeps the five warm-up samples for each version separate. Six alternating pairs of 12 draws gave 72 timed samples per version at each depth. The harness skips active timer queries and rejects disjoint batches.

| Depth  | Median before | Median after | 95th before | 95th after |
| ------ | ------------: | -----------: | ----------: | ---------: |
| 8 m    |         80.38 |        96.26 |      177.41 |     180.68 |
| 0.78 m |         67.07 |        73.73 |      145.41 |     155.55 |

The blocks vary with GPU load. These samples describe a single pass in the small canvas. Fullscreen cost, whole-frame pacing and a swim on a physical phone still need separate checks.

## Repeat

Run in the checkout with its preview at http://127.0.0.1:8080/ and an empty output folder outside the site. The [browser comparison](compare.cjs) reads the previous fragment from local commit `bded07c10d`. It changes the material in memory. The timing run requires the WebGL2 disjoint timer extension. The [measurement](measure.py) uses Pillow, NumPy and SciPy.

```powershell
$study = 'artwork/concepts/coastal-home/2026-12-30-sky-below'
$env:OUT = Join-Path $env:TEMP ('sky-below-' + [guid]::NewGuid())
node "$study/compare.cjs" reduced 1440
node "$study/compare.cjs" reduced 390 --all
node "$study/compare.cjs" valid 1440 --time
python -B "$study/measure.py" $env:OUT
```
