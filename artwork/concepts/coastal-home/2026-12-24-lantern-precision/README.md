# The lamp opening and the maple leaf

December 24, 2026 · Graphics Lab · offline experiments

## The decision

Sirui asked on December 24 to treat the website as “a mini study”. Can fewer numbers preserve a small feature in motion or from a different angle? Start with the [December 14 lamp](../2026-12-14-splats/README.md) and the [tea garden maple](../../../../assets/js/home-scene/garden-maple.mjs). Both have known geometry. The [reading list and next experiments](../../../../docs/graphics-study-2026-12.md) explain the connection to recent research.

## What the pictures show

![Three views from below. The 8-bit lamp has an uneven, pale break at the top of its inner ring.](rim.webp)

**The opening.** The same 8,266 Gaussians, looking up at the shade, with a 390-pixel crop from each 839 × 480 frame. The inner ring is easiest to compare at twelve o'clock. [All four views, both decoders](rim.csv) count every pixel in the original frame where any RGB channel differs by more than 8 on a 0–255 scale. WebP serves only as an illustration. The measurement uses canvas bytes before encoding.

| XYZ format        | Position bytes | 95th percentile displacement | Maximum displacement | Pixels over threshold per view |
| ----------------- | -------------: | ---------------------------: | -------------------: | -----------------------------: |
| Float32 reference |         99,192 |                            0 |                    0 |                              0 |
| 8 bits per axis   |         24,822 |                    1.4691 mm |            1.7529 mm |                    7,080–9,196 |
| 16 bits per axis  |         49,620 |                    0.0062 mm |            0.0069 mm |                           0–24 |

Displacements use the larger result across the two decoders, rounded up to the next 0.0001 mm. Each packed stream includes 24 bytes for three minima and three spans. Each coordinate is rounded to the nearest integer over its axis range. The long cord shares the vertical range with the shade. WebGL2 reads normalized vertex attributes into transform feedback. WebGPU unpacks the same little-endian bytes in a compute shader, padding the final input word as needed. Both agree with a scalar decoder within 0.00000012 m per coordinate.

Both outputs return to the same software splat viewer. Yaw and tilt in degrees are (0, −16), (0, −67), (41, 9) and (123, −31). Only the centres change. The viewer recomputes projection and order for every image. It uses the existing paper colour, footprint, opacity and background. The exercise measures reconstruction error. It cannot compare GPU frame rates, relighting or complete file formats.

![The original seven-point leaf in orange against five green boundary fits.](leaf.svg)

**The leaf.** Take the first leaf from the light shade of the maple, undo its pose in a local basis and walk the perimeter at 512 equal arc-length intervals. Fit separate real Fourier series to both planar coordinates with 1, 4, 8, 16 and 32 harmonics. Count two Float32 offsets plus four Float32 values per harmonic. The reference has fourteen planar pairs. All share a pose. No triangulation, pose or draw cost enters these counts.

Fill the projected outlines at pixel centres with an even-odd test. Divide the intersection area by the union area. The [108 measurements](leaf.csv) cover three square canvas sizes (32, 128, 256), three tilts about the midrib (0°, 37°, 71°) and two sample offsets (0, ½ pixel on both axes). The plot shows the minimum for each shape at 256. These masks isolate a contour. They omit antialiasing, occlusion and wind.

## What I would keep

The 16-bit stream is the one I would carry to a complete lamp comparison. One view still has 24 pixels past the threshold. Keep the real lamp as geometry until the entire replacement can be lit, edited, sorted and drawn within budget. For this small leaf I would keep the triangle fan. A compact low-order fit loses the incisions that identify it. This is a direct contour fit inspired by [Fourier Splatting](https://mbjurca.github.io/fourier-splatting-page/). It does not reproduce the authors' training or renderer.

## Reproduce

From `main`, based on `83b61018f`, with the site's Node dependencies and Playwright Chromium installed, run these commands at the repository root.

```powershell
node artwork/concepts/coastal-home/2026-12-24-lantern-precision/compare.cjs
node artwork/concepts/coastal-home/2026-12-24-lantern-precision/maple.mjs
```

The first uses the full Chromium channel. If no adapter is available it records `webgpu: null` and reports only WebGL2. The recorded run used Chromium 145.0.7632.6 on Windows with an NVIDIA Ampere adapter. Both scripts write to `.jekyll-cache/visual-qa/lantern-precision/`. The full run is retained at `C:/dev/site-takeover-worktrees/tools/out/20261224-house/lantern-precision/`.
