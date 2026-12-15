# A lantern in points

Upper library · 14 December 2026 · 3D-C

How much of a lamp can a cloud of soft points preserve? Start with the [reading lamp section](../2026-12-14-lamp/README.md). Its seven profile rings give us an exact shape to compare against. The original shade closes at both ends. For this exercise we open the lower end by 50 mm.

**Open [lab.html](lab.html) locally in a browser.** The viewer runs offline. Its objects are drawn from equations. No photograph, inference service, model weights or graphics library is involved. This makes the geometry known before any reconstruction experiment.

## Three experiments

1. **Splat.** Turn the point edge-on. The footprint shrinks because the three axes have different lengths. A centre, three scales and a rotation describe a soft ellipsoid. The viewer projects its axes into the camera and blends colour with a Gaussian falloff. Reduce the footprint and watch the edges.
2. **Lantern.** Set the footprint to 35%. The skin separates into individual marks. Return to 100% and look up into the collar. Notice where soft edges fill the gap. The seven sampled rings govern the contour. The bands and cord are stylised. The brightness stays on the paper as you turn. There is no bulb casting light onto a book.
3. **Pair.** At the initial angle the orb sits behind the shade. Enable **Draw the orb last**. Its pixels appear through the paper despite the unchanged positions. Disable that option, move the orb to 180° and orbit the pair. The viewer normally sorts all centres together, back to front. This helps when objects overlap. Long intersecting ellipsoids can still change order within a pixel footprint. [StopThePop](https://r4dl.github.io/StopThePop/) explains why a single depth per splat is approximate.

**One measurement worth keeping.** This lantern uses 8,266 splats, or 562,502 bytes in uncompressed PLY. The original paper alone uses 220 triangles. The PLY also has bands and a cord, so the counts cover different parts. They give no basis for a speed claim. Keep the live lamp as geometry until a replacement passes the same lighting, view and timing tests.

## Inspect the four fixtures in Blender

[Blender 5.3](https://www.blender.org/releases/5-3/) adds native splat import from PLY and SPZ, point-cloud editing in Geometry Nodes and rendering in Workbench, EEVEE and Cycles. Its [rendering notes](https://developer.blender.org/docs/release_notes/5.3/rendering/) describe an emissive default, limited relighting, colour-space differences, incomplete Apply Transform and no native splat export in this release. Keep the original files and transforms. Training or predicting splats from photos is a separate step.

Use the latest stable [Blender download](https://www.blender.org/download/) with these features. Record the exact version. Open a fresh scene, import one fixture at a time as a Stanford PLY with attributes enabled, Z forward and negative Y up. Confirm **3D Gaussian Splat** in the [point cloud properties](https://docs.blender.org/manual/en/5.3/modeling/point_cloud/properties.html). Frame the selection. Keep the object transform unapplied. Check the suspended cord, the lower opening and which side the orb occupies before changing the colour treatment.

| File                  | Points | What to check                                                                                       |
| --------------------- | -----: | --------------------------------------------------------------------------------------------------- |
| `ellipsoid.ply`       |      1 | Rotate to a thin edge. A uniform dot suggests an import or scale issue.                             |
| `lantern.ply`         |  8,266 | The shade is 320 mm high, excluding the stylised cord. The cord goes up.                            |
| `orb.ply`             |  1,470 | The orb is offset in the same coordinates as the shade. Do not centre it separately.                |
| `lantern-and-orb.ply` |  9,736 | Compare with the two separate imports at one camera. Hide the combined file during that comparison. |

The files come from **Save PLY** in each study and **Orb only** in Pair. Reset before exporting. The paired file holds the same two sets of records in order. It has no object IDs. Preserve separate originals for editing. Each vertex has 17 little-endian floats, including log scales, a scalar-first unit quaternion, logit opacity and degree-zero spherical harmonic colour. There are no learned directional terms. See the [reference encoding](https://github.com/graphdeco-inria/gaussian-splatting/blob/main/scene/gaussian_model.py) and [Blender importer](https://github.com/blender/blender/blob/main/source/blender/io/ply/importer/ply_import.cc).

### Repeat the checks

From the repository root with its existing Playwright installation, the following command writes the fixtures and screenshots to `.jekyll-cache/visual-qa/splat-lab/`. A copy of the HTML alone also runs without Playwright.

```powershell
node artwork/concepts/coastal-home/2026-12-14-splats/check.cjs
```

From the unpacked kit directory, with a Blender 5.3+ executable on PATH, run the optional [import check](blender_check.py). When running from the repository, supply the script path above and the generated fixture directory in place of the final dot.

```powershell
blender --background --factory-startup --python-exit-code 1 --python blender_check.py -- .
```

The check runs in a fresh process and saves nothing. It checks the type, attributes and point counts. A successful import still needs visual inspection. Chromium on the Windows laptop passed the offline interaction and binary tests. Blender import, render fidelity and trained reconstruction remain unmeasured.

## Pick the experiment by the question

| Question                                           | Starting point                                                                                                                                                                                                                                                                                                              | Test that could disprove the result                                                                                                                      |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Can a generated still support a small camera move? | [SHARP](https://apple.github.io/ml-sharp/) predicts a Gaussian scene from one image for nearby views.                                                                                                                                                                                                                       | Move sideways until a previously hidden edge is revealed. Record the first hole or stretched texture.                                                    |
| Can we invent the far side of a prop?              | [LGM](https://arxiv.org/abs/2402.05054) can use synthesized multi-view images to make a 3D asset.                                                                                                                                                                                                                           | Check opposite sides for conflicting details. Label unseen surfaces as inferred even when visually plausible.                                            |
| Can we reconstruct the measured object?            | [Original 3DGS](https://repo-sam.inria.fr/fungraph/3d-gaussian-splatting/) fits posed views. [pixelSplat](https://openaccess.thecvf.com/content/CVPR2024/papers/Charatan_pixelSplat_3D_Gaussian_Splats_from_Image_Pairs_for_Scalable_Generalizable_3D_Reconstruction_CVPR_2024_paper.pdf) studies the sparse two-view case. | Hide a camera arc during fitting. Inspect the collar and silhouette from inside that arc against the known mesh.                                         |
| Can we move one object and keep the room?          | Keep the empty room and object layers. [Gaussian Grouping](https://www.ecva.net/papers/eccv_2024/papers_ECCV/html/4195_ECCV_2024_paper.php) learns instance membership for scene editing.                                                                                                                                   | Move the prop. Look for its old shadow, missing background, floating fragments and depth swaps. Compare against the empty-room image.                    |
| Can the paper change under a different light?      | [GS-IR](https://openaccess.thecvf.com/content/CVPR2024/papers/Liang_GS-IR_3D_Gaussian_Splatting_for_Inverse_Rendering_CVPR_2024_paper.pdf) estimates material and lighting information. [nvdiffrec](https://nvlabs.github.io/nvdiffrec/) produces meshes, materials and environment lighting.                               | Turn the bulb off, move a side light and inspect the paper and book separately. Neither method alone establishes the paper’s transmission or scattering. |

### A first controlled comparison for the RTX desktop

Use original synthetic renders of one lamp and a matte reference card before working from generated scenery. Keep the real dimensions, camera matrices, exposure and colour transform. Save a clean background. Capture the lamp and orb separately, then together. Start with three elevations and twelve azimuths each. Reserve a contiguous 60° sector at each elevation before fitting. Record the held-out camera IDs. Treat these counts as a proposed pilot.

Use one front image for a nearby-view prediction. Use the remaining allowed cameras for a multi-view fit. Keep one view from directly below and one switched-light condition entirely out of training. Compare the same cameras with the mesh. Measure the opening in pixels, check the occlusion boundary on a slow orbit and inspect the card under the lamp. A hole that fills in, a highlight that stays fixed to a moved object, or light that remains on the card with the bulb off is a failure. A pleasing front view alone cannot resolve these ambiguities.

For the website, first try a fixed, distant part of the coast. Keep the interactive doors, collision mesh, glass, water and lamp geometry. Measure matched camera paths and buffers under ordinary load, cold and warm. Compare transfer bytes, time to first useful picture, peak memory, CPU sort time, GPU time and p95 frame time. Check movement, reflections, reduced motion and loss of the graphics context. Reject if the visual benefit disappears at normal viewing distance, frame time regresses outside repeat variation, or startup and memory costs erase the gain. A mesh fallback stays available.

No training or third-party distribution is required for this lesson. Check the exact code, weight, image and output terms before using any research implementation beyond a local evaluation. Keep this experiment outside the production scene.
