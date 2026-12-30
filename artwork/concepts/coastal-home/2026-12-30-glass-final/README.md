# The last glass draw

**The shaded glass passes with the original material programs.** For one 640 by 360 bar crop at three seconds, all 1,718 glass pixels meet the 1/1024 linear RGBA limit in both lamp states. The readback is immediately after the main transmission pass. Twenty-one transparent draws follow it.

The [CPU comparison](compare.py) uses the corrected opaque and rear passes from the earlier glass study. It computes diffuse and specular illumination for the front surfaces, then replaces the transmitted fraction of diffuse light. Reprojecting those surfaces gives the same 1,718 unique addresses. The sun remains occluded across the entire normal-bias range of the four-by-four shadow filter. No reference pixel colors enter prediction.

| Maximum error                 |      Dark |       Lit |
| ----------------------------- | --------: | --------: |
| All 230,400 input pixels      | 0.0006104 | 0.0006714 |
| Amber bottles, 305 pixels     | 0.0000362 | 0.0000413 |
| Olive bottles, 244 pixels     | 0.0000239 | 0.0000239 |
| Clear glassware, 1,169 pixels | 0.0006762 | 0.0007596 |

The lamp changes 201 measured pixels by more than the limit. The largest error in the predicted change is 0.0001089. Removing specular reflection fails all 1,718 pixels. Omitting the back faces fails 1,366.

## Why stop the measurement here?

[The captures](comparison.json) show that seven later draws change these addresses in each lighting state. A curtain affects 128. The two faces of the facade affect 1,718 each, the lounge door 1,296 each and the terrace guard 1,656 each. Every final pixel differs from the earlier glass by more than the limit. These checks cover a static material comparison. Final composition, postprocessing and speed need their own tests.

The [first tap](add-tap.cjs) kept the earlier optical-field instrumentation. Switching that code on changed 24 channels before transparency and 14 afterward, by at most 1.49e-8. It fails exact repeatability. The [second tap](clean.cjs) reads the same boundary without changing the glass shaders. All seven readbacks match their respective lamp-state controls exactly. Every later draw repeats exactly at the sampled addresses.

Both captures match the earlier wide run's camera, 253 geometry and state signatures and lighting textures. Twelve probe coefficients differ from the older opal capture. They belong to region 7. The glass only uses region 10. The held-out depth images match opal byte for byte.

## Through the curtain and windows

What reaches the viewer when the shelf light switches on? [The ray test](window.py) starts from the two predicted glass colors. It projects the saved curtain, facade, door and guard meshes, then checks which faces cross each pixel centre in front of the bottles. It uses the two yarn widths and the weave angle for the curtain. It uses the view angle and the captured Fresnel formula for each pane. The finest changes in yarn density and the hem are omitted in this approximation.

The light on the transparent surfaces is held fixed in this test. Subtracting the two frames cancels their own reflected color. Each intervening surface passes a fraction of the difference from behind it. The measured colors are opened only for scoring. The list of seven draws comes from the earlier readbacks. This is a replay of those draws, with the fourteen unchanged draws treated as pass-throughs.

| Replayed change       | Pixels above 1/1024 out of 1,718 | Peak linear RGB error |
| --------------------- | -------------------------------: | --------------------: |
| All seven draws       |                                0 |             0.0000964 |
| Omit the curtain      |                               18 |              0.001883 |
| Omit the glazing      |                               36 |              0.002612 |
| Omit all seven layers |                               58 |              0.002612 |
| Leave the lamp off    |                              165 |              0.020381 |

The [per-draw checks](window.json) compare both coverage masks and the change in light after each of 21 draws. Up to three folds of fabric cover the same pixel. The last readback matches the measured scene difference at those addresses. This establishes the change for one camera and time. The absolute color of the late reflections, the complete frame after postprocessing, motion and GPU cost still need separate tests.

## Replay

Set ROOT to the external study root used for the corrected glass-rear test. CODE is this folder and ARCHIVE contains the preceding glass-rear and glass-wide experiment directories. Use a fresh external folder called `2026-12-30-glass-final` under ROOT. Reuse the two saved runs for CPU-only verification.

```powershell
node "$CODE/add-tap.cjs" "$ROOT/2026-12-30-shelf-wide/capture/cross-check.cjs" front-probe.cjs
node "$CODE/clean.cjs" front-probe.cjs "$ROOT/2026-12-30-shelf-front/fields.bin" clean-probe.cjs
$env:NODE_PATH="$REPO/node_modules"
$env:OUT="$PWD/live1"
node front-probe.cjs
$env:OUT="$PWD/live2"
node clean-probe.cjs
python -B "$CODE/compare.py" $ROOT $ARCHIVE live1 live2 --check --dump predicted
python -B "$CODE/window.py" $ROOT predicted --check
```

The captures require the prior loopback scene on port 8080 and the same hardware. The Python commands need NumPy and the saved files. Add `--all` to `compare.py` to require the first instrumented capture to pass as well. That command exits 1. The dump folder holds the two predicted arrays as little-endian float32 RGBA in mainAddresses order with flat uint32 pixel addresses. Use `--record` only for a separate run in an empty output folder.
