# A way out for the light

## Question

Sirui asked for light passing through paper to look more diffuse than light escaping from the opening. On December 14 he suggested looking at modelling tools. First I checked whether the reading lamp above the library has an opening.

## Section

![Measured shade beside an open-bottom study, showing the axial clearance from the lower end of the source](section.svg)

[Rebuild the drawing and check the ray](section.mjs) with `node artwork/concepts/coastal-home/2026-12-14-lamp/section.mjs` from the repository root. The profile comes from the delivered mesh, rounded to millimetres. The line source comes from the installation in the manifest. The three pairs of dots mark the [authored hoops](../../../../bin/coastal_private_reading.py). Stroke widths and the warm wash are illustrative.

## Finding

The [lathe](../../../../bin/coastal_office.py) caps the first and last rings. Each 50 mm end of the exported paper has 14 triangles across it. A downward ray from the lower end of the source hits paper. In a copy in memory, omitting only the lower cap lets that ray through. The shade drops from 220 to 206 triangles. The original GLB stays intact.

This tests geometric clearance only. The renderer uses a separate analytic source. Opening the surface alone cannot establish how much light reaches the book. Compare the underside and the reading plane at fixed exposure before choosing a lip, a two-sided paper response or a change to the light distribution. Avoid changing the shared lathe default.

## Where the light lands

The left of the graph is the centre of a matte card, 340 mm below the lamp. With the cap in place the card still receives light through the shade. Removing the cap gives the centre a direct view of the source. Beyond the central pool the two curves nearly coincide.

![Mean linear luminance in eight millimetre rings. The two curves separate near the axis and come together toward the rim.](reading-plane.svg)

| Lower end     | Centre, radius under 40 mm | Outer ring, radius 160–200 mm |
| ------------- | -------------------------: | ----------------------------: |
| Source off    |                          0 |                             0 |
| Paper cap     |                   0.109202 |                      0.089291 |
| 50 mm opening |                   0.308032 |                      0.089440 |

In this run the centre brightened by a factor of 2.82. The outer means differed by 0.17%. The second difference is small enough that a repeat with a different sampling seed matters before interpreting it. The shaded intervals mark the regions used for the table. Values are relative scene-linear luminance from the EXR frames. The plot averages pixels in 8 mm rings to reduce sampling noise.

**What the comparison holds fixed.** The [Blender script](reading_plane.py) rebuilds the seven rings with 16 sides from the original dimensions. It changes only the 14 triangles across the bottom. Nine warm, 4 mm radius light samples span the 160 mm installation line, starting 75 mm above the opening. Their powers sum to 3 W. The card reflects 80% diffusely. A diffuse surface and a Translucent BSDF approximate thin paper. Those optical properties and the power are choices for this experiment. The house uses a separate analytic light, with no calibrated mapping to these watts.

The experiment isolates this shade in a dark room. It omits the brass wire, furniture and reflections from the room. The [splat study](../2026-12-14-splats/README.md) asks whether a point cloud retains its bands under a side light. Here the surface is a mesh so we can change its opening independently of the material. The result supports testing a distinct direct beam in the house. A live change still needs a comparison at the actual reading distance and exposure.

From the repository root, with Blender 5.3.1 on PATH, run the following. The laptop used Cycles on two CPU threads, 192 × 192 pixels, 48 samples per pixel and seed 13. The output folder must exist. Add `--plot-only` after the folder to read the existing three EXRs without rendering again.

```powershell
$lab = ".jekyll-cache/visual-qa/splat-lab"
New-Item -ItemType Directory -Force -Path $lab | Out-Null
blender --background --factory-startup --threads 2 --python-exit-code 1 --python artwork/concepts/coastal-home/2026-12-14-lamp/reading_plane.py -- $lab
```

The PNGs, linear EXRs and graph are in `reading-plane/` under the chosen folder. The script saves no scene file.

## Record

[Scene at bc3fe2760](https://github.com/DylanTao/dylantao.github.io/commit/bc3fe27607194102ba7502539ccd7ac72dd4a849) on main. The figure and its generator live here. The laptop preview is in `.jekyll-cache/visual-qa/c1-dec14/section.png`. [Next comparison](../../../../docs/design-experiment-backlog.md#december-14--study-one-paper-lamp-in-section).
