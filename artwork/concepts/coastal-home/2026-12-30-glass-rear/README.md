# Through the back of the glass

**The earlier capture passes the entire transmission input and the front glass test.** The newer capture fails its separate repeatability check. A [difference in how the wing bends](../2026-12-30-gull-clip/README.md) accounted for the last pixel in the original run. The [corrected reconstruction](corrected.json) includes every one of the 230,400 input pixels in both lighting states. No pixel is masked during scoring.

This is a CPU experiment combining two saved WebGPU renders with a new back-face rasterizer and lighting calculation. It covers one view of the bar at 640 by 360. It makes no timing claim.

The rear pass touches 6,898 multisample positions across 1,926 pixels. The amber bottles account for 1,221 positions, the olive bottles for 1,000 and the clear glassware for 4,677. Their combined coverage matches the earlier four-sample hardware pass at every pixel. All 1,718 foreground transmission records also match their addresses. The reference colors enter only during scoring.

| Largest error in a linear channel           |      Dark |       Lit |
| ------------------------------------------- | --------: | --------: |
| Rear glass pixels in the transmission input | 0.0006104 | 0.0006714 |
| Foreground transmitted light                | 0.0007049 | 0.0007917 |
| Entire transmission input                   | 0.0006104 | 0.0006714 |

The original limit is 1/1024. The change in foreground light peaks at 0.0001134 error. Of 1,718 records, 205 change by more than the limit under native lighting. Omitting the rear surfaces fails 1,575 foreground records with the lamp off. Blacking out pixels with any missing gull sample before evaluating rear transmission fails 67 rear pixels. The foreground check concerns transmitted light alone. The final shaded foreground and postprocessing remain open.

## Inputs and controls

[The reconstruction](study.py) reads the 27-draw study and the two corrected gull draws. It uses the hardware opaque resolves wherever all four samples are available. At mixed and missing pixels it combines sample colors from both runs and averages them after half storage. A control that averages every pixel on the CPU introduces a miss at pixel 110135 with the lamp off. The original joint calculation placed the wrong feather in one sample at pixel 201887. The corrected calculation resolves that sample, including in the full-frame comparisons.

The CPU rasterizer projects the decoded glass triangles and tests them against the opaque triangles at the four sample locations. It computes surface normals, derivative roughness, fixture lighting, probe irradiance, sun visibility, filtered environmental reflections and the transmitted part of diffuse light. It assumes the installation and probe bindings of the captured shelf draw for this room. The glass draws carry their optical parameters separately. [Geometry checks](geometry.json) confirm positions, indices, normals and white vertex colors from the delivered Draco asset. The comparison uses the same archived front geometry and CPU optical filter as the lamp response study.

[Both captures](results.json) share all 253 draw signatures. The newer wide capture also fails the exact full-image control over 14 channels. The earlier opal capture passes that control. The two raw comparisons keep both failures visible.

## Reproduce

Use the raw inputs from the [shelf light trial](../2026-12-30-glass-wide/README.md) and the corrected replay at `2026-12-30-gull-clip/corrected/rigged`. The earlier replay at `2026-12-30-shelf-gull/normal/rigged` is the negative control. Set OPTICS to the directory containing the previous test's `glass.py`. Use Python with NumPy, and Node for the optional geometry check.

- Run `python -B study.py ROOT OPTICS`. The strict frame test exits 1 on the saved inputs.
- Run `python -B study.py ROOT OPTICS --check`. The recorded result, including the failures, must match. This depends on the original numerical environment.
- Run `node proof.cjs REPO ROOT/2026-12-30-shelf-cross` and compare the printed records with `geometry.json`. REPO points to the site checkout.
- Add `--original-joints` to repeat the first run with the original failure. Its result is in `results.json`.

Use `--record` only in a separate empty output directory. It writes `corrected.json` or `results.json` in the current directory. Keep the original evidence.
