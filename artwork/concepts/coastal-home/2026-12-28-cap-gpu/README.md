# Where the cliff ends

December 28, 2026 · Y21 · Windows PC · geometry and repair at `e31246634`

At the far end of the beach, the [first comparison](../2026-12-28-cliff-light/README.md) found a speckled wedge where two faces occupied the same plane. The [repair](../../../../assets/js/home-scene/north-cap.mjs) already runs on the site. Would it remove those speckles in both WebGL and WebGPU as the camera moved?

![Two views of the same cliff edge. A dark, stippled strip below the overhang on the left disappears on the right.](comparison.png)

WebGPU at 7:30 pm, June 21 in La Jolla. Left, the original mesh. Right, the same mesh after the repair. Each panel shows 120 × 214 pixels from the 4K frame at four times their size. Blue marks the transparent background.

## What changed

The table counts pixels where WebGL and WebGPU differed by more than two levels on any 8-bit RGB channel. All eight original afternoon and evening images matched the [archived hashes](../2026-12-28-cliff-light/runs.csv). The 70,481 packed vertices stayed identical and both versions drew 128,518 triangles.

| Camera                                                        | Original | Repaired |
| ------------------------------------------------------------- | -------: | -------: |
| 1440p at 2 pm or 7:30 pm, each                                |       31 |        2 |
| 2160p at 2 pm or 7:30 pm, each                                |       35 |        1 |
| Nine 1440p positions at 7:30 pm, including the centre, summed |       76 |       10 |

The camera and target moved together along Z in three-centimetre steps from −12 to +12 cm. At most two pixels differed by more than two levels in any repaired view. Every one had already differed in the corresponding original. Each view passed the [original coverage and colour checks](../2026-12-28-cliff-light/README.md#where-the-two-pictures-differ).

Two renderers can agree simply because both draw nothing. I also viewed just the 81 end faces from four metres away, looking straight at the cliff. Both renderers covered all [63 old contact points](../2026-12-28-cliff-light/contacts.csv) before the repair and none afterwards. Both still drew **63 of 63** points shifted 65 cm inland. The same checks held at the corresponding pixels in the two original beach views.

Keep the repair. This checks sampled views of the matte cliff. The house, water, full materials, continuous motion cost and memory still need a separate comparison.

## Repeat

From the repository root with the project dependencies and Playwright Chromium installed, choose a fresh output directory. [The harness](measure.cjs) serves local files within one browser, adds the repair before packing the mesh in memory and reuses the archived renderers. [Each pose](sample.mjs) has its own draw and readback. The hardware and exact control images are specific to this PC.

```powershell
$env:OUT = ".jekyll-cache/cap-gpu-repeat"
node artwork/concepts/coastal-home/2026-12-28-cap-gpu/measure.cjs
```

Chromium 145.0.7632.6 reported an RTX 3080 Ti via ANGLE D3D11 and NVIDIA Ampere via WebGPU. The six JSON reports matched byte for byte across two runs. Full centre frames, hashes and measurements are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-28-cap-gpu/check`.
