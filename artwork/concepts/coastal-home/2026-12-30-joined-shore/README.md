# The house in the surf

At the low crossing, a pixel high in the window changed when I changed the colour of the ocean below. There was no directly visible water at that pixel. **The joined depth and the water shading passed. One of 460,800 pixels still fails the full-colour check.** Keep WebGL2 on the site. This run used the shore at `86389c67c8`. The [next comparison](../2026-12-30-shore-glass/README.md) traces that pixel to a refractive bottle.

![Two native views, the reflection and shoreline recomputed in WebGPU, and where withholding building colour affects the water](joined.png)

## What ran

The earlier [mirror replay](../2026-12-29-reflected/README.md) used a fixed 14 m water column and no swash. Here the [browser capture](prepare.cjs) runs the actual ocean and shore material on its 51,200 triangles. I used the [corrected curtain shadows](../2026-12-30-mirror-bound/light/README.md), an RTX 3080 Ti and the same fixed 16:15 Pacific light on December 25. The low crossing at 3 s and the closer shore at 3.35 s have separate [camera matrices](frames.json). These are two inspection views at 640 × 360 before the site’s final post-processing. The 384 × 384 planar reflection comes from each actual WebGL frame.

[WebGPU](replay.cjs) takes captured wave positions, normals, local roughness, swash, sky light, direct lighting and water-column terms. It reprojects the bent ray against the clipped reflection depth, applies the seven-tap filter and water Fresnel with the shore-dependent grazing guard, mixes foam and fog, and [joins the shore](join.wgsl) using both depth fields. The port uses a nearest hardware sampler for float depth, requiring the optional float32-filterable feature on this adapter. It receives the scene without water and two foreground-response probes. Neither the ordinary water colour nor the completed reference enters the shader. The first and last native water targets agree byte for byte. GPU repeats are exact.

The renderer still needs WebGL to supply the geometry, lighting and mirror inputs. This is a test of the reflection and composition stage in isolation. The large diagnostic arrays and readbacks make this unsuitable as a live frame-cost or memory comparison.

## What failed

Each count in the table is the number of pixels with an absolute channel error greater than 1/1024 in scene-linear RGB. [The full table](samples.csv) also records controls and peaks. Coordinates start at the lower left.

| Comparison to WebGL                                                     | Crossing | Shore |
| ----------------------------------------------------------------------- | -------: | ----: |
| Visible water with manual integer depth lookup                          |       10 |     2 |
| Visible water with hardware nearest lookup                              |        0 |     0 |
| Whole view using only depth to choose a layer                           |       41 |   126 |
| Whole view with measured foreground response                            |        1 |     0 |
| Same response check with transmitting objects removed in both renderers |        0 |     0 |

All 12 integer-lookup misses fell on screen row 91 within 0.001 of a reflection texel boundary. Hardware sampling eliminated them. The peak linear colour error across 168,098 water-depth candidates was 0.000127 or less. The swash weight exceeded 0.02 at 95,621 of those samples. WebGPU recovered the minimum of the two depths exactly across both full frames. Each view had one depth tie where the implementation counted water and the colour probes saw no contribution. Exact depth alone cannot certify visibility.

To measure the foreground response, I substituted black and then white for the water output. Per channel the predicted colour is black plus the white-minus-black difference times water colour. An independent constant teal patch passed in both views. [Recomposing on the CPU](measure.py) using the original WebGL water instead of WebGPU produced the same remaining error, 0.001346 at (306, 241). Two crossing pixels outside direct water coverage changed with the water swatch. Both responses disappeared when I withheld transmitting objects. The next useful test is to follow the refracted lookup to a different pixel through the actual transmission buffer. A local blend cannot do that.

## Does the house actually show?

I made a second pair of mirror draws for the right column. With colour writes suppressed on façade, selected terrace and library elements and room meshes, **4,957 crossing and 8,188 shore pixels** changed by more than 1/1024. Draw totals and depth were identical, and restoring colour returned every mirror sample. The second draw setup differs in colour from the original live mirror at 14,708 and 9,907 texels, respectively, despite equal depths. Its result measures sensitivity within that pair only. The main comparison always uses the original mirror. Treating the reflection depth as sky changed 49,586 and 44,616 water pixels in the main comparison.

## Reproduce

`python verify.py` checks archived records and reports the failed gate. `python verify.py . --strict` exits nonzero while the full-colour error remains. Use the matching checkout with a local serve at port 8080, Node, Chromium Playwright, NumPy and Matplotlib. Run from the site root. The driver reuses the earlier [reflection](../2026-12-29-reflected/mirror.wgsl), [wave](../2026-12-29-wave-port/waves.wgsl) and [camera](../2026-12-29-reflected/frames.cjs) code. All new buffers and generated scripts stay in a fresh external folder.

```powershell
$env:STUDY=(Resolve-Path artwork/concepts/coastal-home/2026-12-30-joined-shore).Path
$env:NODE_PATH=(Resolve-Path node_modules).Path
$env:WORK=(New-Item -ItemType Directory -Path (Join-Path $env:TEMP ("shore-"+[guid]::NewGuid()))).FullName
$env:OUT="$env:WORK/run"
node "$env:STUDY/prepare.cjs"
node "$env:WORK/capture.cjs"
node "$env:STUDY/replay.cjs" final
python "$env:STUDY/measure.py" final
python "$env:STUDY/verify.py" "$env:WORK/final"
python "$env:STUDY/plot.py" final
```
