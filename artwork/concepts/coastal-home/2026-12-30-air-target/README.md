# The buffer that holds the air

**The second color buffer can be smaller.** In this fixture one full-screen triangle composites the atmospheric haze. It reads the depth of the geometry beneath it. The destination of that triangle does not need a second copy of the depth. Keeping the scene on a fixed render target also allows that destination to hold a single color sample per pixel.

We tested the original pipeline, a depth-free destination with the original color sample count, and a depth-free destination with one color sample. The camera and the scene's samples stayed fixed. The [frame records](comparison.json) show exact agreement in the half-float HDR image entering bloom, the half-float image leaving bloom and the displayed RGBA8 image. All 15 states passed on one RTX 3080 Ti with WebGL2, Chromium ANGLE/D3D11 and Three r164.

| Drawing buffer         | Scene MSAA requested and reported | Removed depth only | Removed depth and extra color samples |
| ---------------------- | --------------------------------: | -----------------: | ------------------------------------: |
| 544 × 460 embed        |                                 4 |           3.58 MiB |                             11.22 MiB |
| 585 × 1266 phone-sized |                                 2 |           6.36 MiB |                             17.66 MiB |
| 1440 × 900             |                                 4 |          18.54 MiB |                             58.09 MiB |
| 2560 × 1440            |                                 2 |          31.64 MiB |                             87.89 MiB |
| 3840 × 2160            |                                 0 |          23.73 MiB |                             23.73 MiB |

For each actual framebuffer the probe queries depth type, bit sizes and sample count. The table sums width × height × max(1, samples) × (depth bits + color bits) / 8, including the resolved and multisampled attachments. A driver may pad, compress or retain backing stores. No frame time or resident memory was measured.

[The actual site module](live.json) passed the same 15 cases. Its built file and original source matched the two hashes in the local Jekyll module manifest. The separate temporal check preserved the depth of the plane after returning from underwater and after switching between zero, two and four scene samples. On the original pipeline that check found four color samples and a depth texture in the destination.

The live estimate budgets four bytes for each depth sample. The admission checks for the high tier and the extra palm pass keep the previous allowance. That way the new space remains available when the visitor changes rooms.

## What changes between frames

An ordinary frame swaps buffers in the haze and display passes. A submerged camera bypasses haze. The Cosmic print pass replaces the display pass and leaves its input in place. A change of look or submersion can therefore leave the next render pointing to the wrong target. The trial explicitly restores the scene target as input and the color-only target as output before each composer render. The print tap still receives the original scene depth. The fixture changes views and sample counts in one renderer and returns to the starting frame. The probe also checks that entering the water and enabling the print look each change the visible result.

The camera looks at deterministic geometry with a bright lamp, narrow edges and multiple depths. The fixture invokes the actual atmosphere, haze, bloom, print and output code. It exercises the submerged camera flag and fog switch, without simulating waves or a swimmer. Room mode calls the contact passes. This is a test of final render targets, independent of the animated house and its live camera. A phone-sized canvas uses the same desktop GPU.

## Twelve full-size images

The [house comparison](house.json) alternates two runs of each version at 2560 × 1440. Each viewpoint matched its old image exactly on at least one visit. The second pair of exterior images differed where foliage meets the hill. The separate runs use the real scene, including shadows, so the comparison also includes the [change to the camera turn](../2026-12-30-orbit-shadow/README.md).

| View          | Changed pixels in pair 1 | Changed pixels in pair 2 | Changes between the two new visits |
| ------------- | -----------------------: | -----------------------: | ---------------------------------: |
| Study         |                        1 |                        0 |                                  1 |
| Outside       |                        0 |                       51 |                                 51 |
| Distant coast |                        0 |                       15 |                                 15 |

Each frame contains 3,686,400 pixels. The old visits matched one another. The repeating fixture above isolates the buffer change. The actual house visits do not establish pixel identity across reloads.

## Reproduce

Run from the portfolio repository root with Playwright Chromium installed and the corresponding site on http://127.0.0.1:8080. Set CODE to this archive and OUT to a fresh folder outside the checkout. No build, server or checkout edits are performed.

```powershell
python -B "$CODE/audit.py" "$CODE/comparison.json"
node "$CODE/depth.cjs" "$OUT/replay" --single --full
python -B "$CODE/audit.py" "$OUT/replay/comparison.json"
```

The control is read with `git show 14c2dc13fb:assets/js/home-scene/realism.mjs` and checked against its original SHA-256 after normalizing line endings. The same source generates both isolated changes. Only the tested module and the fixture page are replaced by Playwright routes. The remaining modules come from the local preview. Use the original revision for all dependencies when reproducing the historical run.

For a current single-sample implementation, use the following pair. This mode rejects an unchanged control or a preview that differs from the working copy. It records raw and normalized hashes of the served and local module, the current commit and module hash, and both routed module hashes in `proof.json`. The only addition to the candidate is an observation hook exposing the internal passes to the fixture. Both implementations use the same surrounding modules in this comparison.

```powershell
node "$CODE/depth.cjs" "$OUT/actual" --live --full
python -B "$CODE/audit.py" "$OUT/actual/comparison.json"
```

To compare the full house from this revision, run the following against the same preview.

```powershell
$env:COASTAL_STILLS_URL = "http://127.0.0.1:8080/"
$env:COASTAL_STILLS_AB = "14c2dc13fb"
$env:COASTAL_STILLS_WIDTH = "2560"
$env:COASTAL_STILLS_HEIGHT = "1440"
$env:COASTAL_STILLS_FULLSCREEN = "1"
node bin/compare_coastal_stills.cjs "$OUT/house"
```

Omit --full for a shorter check through 1440 × 900. Use --generate to check the module transformations offline without launching Chromium.
