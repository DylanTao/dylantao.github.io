# Full-scene check of the sea noise change

29 December 2026 · Y21 · WebGL 2 · Chromium 145 · ANGLE D3D11 · RTX 3080 Ti.

**The shared shader change affects isolated pixels in the complete scene.** The test compares original and candidate GLSL in the site's own realistic lighting and postprocessing. It measures the visible difference, without a physical reference for which pixel is correct. The [matched WebGPU comparison](README.md) separately tests consistency.

![The offshore, bay and submerged frames with paired crops of the strongest repeatable difference](site-proof.webp)

| 1600 × 900 view           | Full image pixels changed | Peak channel difference |  RGB MAE | Unstable control pixels | Stable pixels over 2 levels | Of those, near a noise boundary |
| ------------------------- | ------------------------: | ----------------------: | -------: | ----------------------: | --------------------------: | ------------------------------: |
| Offshore                  |                       414 |                      13 | 0.000115 |                     152 |                           4 |                               4 |
| Looking toward the house  |                       628 |                      25 | 0.000169 |                       5 |                           5 |                               5 |
| Submerged over the seabed |                       442 |                      21 | 0.000137 |                       0 |                           4 |                               4 |

All 13 repeatable changes greater than two 8-bit levels overlapped the boundary probe. At bay pixel (1587, 764), RGB went from (40, 63, 41) to (30, 38, 22). Beneath the surface, pixel (233, 375) went from (50, 68, 42) to (68, 89, 57). Five reef draws used each shader version on the submerged camera at (−4, −8.94, −39). These results support a narrow numerical consistency change. They do not demonstrate faster rendering, visibly smoother animation, or portability across drivers.

The complete frame is measured before the montage. The right column of images magnifies 15 × 15 pixels around the largest repeatable change using nearest-neighbour sampling. Lossy previews are for orientation. See [full measurements](site-proof.json) for exact values. Each row uses the same scene, camera, light and reduced-motion settings for all six samples. Local time is fixed, quality is standard, temporal accumulation is off and resolution is held at 1. Calls to the affected programs are checked separately for the two surface views and the submerged reef.

- Compare two original frames, two modified frames, a boundary probe, and a final original. The full-image numbers use the second original and first modified. The stable subset excludes any pixel that varied between original repeats or between candidate repeats.
- The boundary probe overrides noise only within 0.0001 of a cell edge on either axis. The last column counts overlap with the resulting visible mask. Postprocessing can spread changes, multiple noise calls can affect a pixel, and the override can itself alter code generation. This locates suspects without identifying a driver mechanism.
- The camera orbit normally stops 32 cm above sea level. A lab-only eye placement before the normal water classification lets the site choose its underwater renderer. The script checks the submerged flag, actual camera position and reef shader draws. No changes to the site, navigation or shader files were needed.

From the repository root with the site on port 8080, run the capture with a fresh output directory. The browser records the served module hashes and adds instrumentation within its own page only.

```powershell
$lab = 'artwork/concepts/coastal-home/2026-12-29-wave-port'
$env:OUT = Join-Path $env:TEMP ('sea-check-' + [guid]::NewGuid())
node "$lab/living.cjs"
node "$lab/site-proof.cjs"
```
