# Matching mirror shadows to the map in use

The [sandstone replay](../2026-12-29-mainland-wgsl/README.md) showed a large difference between page loads even when substituting the original WebGL colors. The follow-up reproduced a timing-dependent cause in the native renderer. A recently moved camera could apply the shadow bias for its next sun map while drawing the mirror from the previous map.

![Native mirror at the left, errors in orange after a recent move, and the projection-matched control at the right](error-map.png)

## Experiment

Two independent Chromium loads used the same three camera poses and mirror capture numbers. The first placed each camera early. The second moved shortly before the last two captures. This exposes the 600 ms transition between a moving shadow fit and a settled one. The light was fixed to December 25, 2026 at 16:15 Pacific. Replays use the same wave seconds and 384 × 384 mirror dimensions as the previous study. See [poses](poses.csv) for the elapsed times. The captures were performed on NVIDIA Ampere.

| Mirror frame | Settled half-width | Recent half-width | Projection actually bound on both | Native full mirror differences above 1/1024 |
| ------------ | -----------------: | ----------------: | --------------------------------: | ------------------------------------------: |
| 48           |               23 m |              23 m |                              23 m |                                           0 |
| 62           |               22 m |              28 m |                              22 m |                                       1,068 |
| 76           |               19 m |              21 m |                              19 m |                                       1,038 |

At frame 62 the **only differing input category** for the eight isolated sandstone draws was shadow bias. At frame 76 the packed shadow texture also changed. The camera, mesh attributes and indices, model transforms, material, lighting, shadow projection, light field and prefiltered environment agreed. See [input hashes](hashes.csv) and the [finer per-load breakdown](inputs.csv).

## Interventions

The WebGPU replay receives raw inputs without WebGL reference images. The table counts jointly covered sandstone samples with any absolute linear channel difference above 1/1024 against the recent-camera state. Each row starts from the settled capture and replaces only the named inputs.

| Changed inputs           | Frame 62 | Frame 76 |
| ------------------------ | -------: | -------: |
| None                     |      945 |      935 |
| Packed shadow atlas only |      945 |      935 |
| Depth bias only          |      946 |      935 |
| Normal bias only         |       13 |       12 |
| Both biases              |        0 |        0 |

Replacing both bias values reproduced the recently moved material bit for bit, even with the earlier atlas. The normal offset accounts for most of the effect. Depth bias alone slightly increased the number of differences on frame 62. [All swaps](rgb.csv) include the unchanged projection and environment, an unweathered control and native WebGL references for both states.

A separate control recovered the orthographic span from the length of the bound shadow matrix's first spatial row. The reciprocal of the third row length gives the depth range. Reapplying the site’s bias formulas with those dimensions restored the settled result exactly. A third native WebGL load made the same temporary substitution, then restored both original uniforms. Every full mirror pixel matched the settled reference during the intervention. Returning the old values reproduced each original frame.

## Production check

Both fresh live loads fetched the queued-bias controller and shadow cache with the fit-20261229 version. The measured response hashes begin with 4c90c3427670 and be4450c53d2c respectively. They match the files under `/tmp/_site/assets/js/home-scene` in the Jekyll container. The served shadow fit ends at `target.updateMatrixWorld()` and leaves the update flag alone.

The original pair differed on 2,838 of 442,368 mirror texels, with 2,106 above 1/1024. The new pair differed on zero. The isolated draws agreed and the entire mirror matched the original settled frames exactly. Through moving water, the original pair differed on 99,520 of 5,128,583 samples. Of these, 266 differed by more than two codes, with a peak of eight. The corrected comparison matched on every sample. The moving-wave control changed 2,407,649 samples by more than two codes in each build.

The original failure remains in [native mirror results](mirror.csv). The water test uses four wave offsets per camera, holds the settled depth constant and counts RGB differences above two 8-bit codes. [Water rows](waves.csv) include a repeat and a moving-wave control. This is a controlled color experiment. It makes no performance claim and does not cover other poses, ocean depth changes, device types or lighting states.

## Reproduction

Run `python verify.py` in this archive for the saved evidence. New raw captures require the historical pre-fix controller for the first step and the queued-bias controller and shadow cache for the second. Keep separate page loads on the same served build within each step. From the site root, set STUDY to this directory and WORK to a new external folder. Use localhost port 8080 and the installed Playwright Chromium, NumPy and Pillow.

```powershell
$env:NODE_PATH=(Resolve-Path node_modules).Path
New-Item -ItemType Directory -Path $env:WORK
node "$env:STUDY/prepare.cjs"
node "$env:STUDY/interleave.cjs"
node "$env:STUDY/collect.cjs" before
node "$env:STUDY/transplant.cjs"
node "$env:WORK/transplant-run.cjs" swaps early late
python "$env:STUDY/measure.py" swaps
python "$env:STUDY/paired.py" before
node "$env:STUDY/waves.cjs" before
python "$env:STUDY/figure.py"
```

Once both fixed modules are served, continue in the same external folder.

```powershell
docker compose exec -T jekyll sha256sum /tmp/_site/assets/js/home-scene/controller.mjs /tmp/_site/assets/js/home-scene/shadow-cache.mjs
node "$env:STUDY/collect.cjs" after
python "$env:STUDY/paired.py" after
node "$env:STUDY/waves.cjs" after
python "$env:STUDY/verify.py" --collect swaps
```

The [capture manifest](sources.csv) contains response hashes, pose hashes and fit records. Fit arrays contain the camera-set frame, elapsed milliseconds, requested extent, sampled projection extent, normal bias and depth bias. The experiment never modifies the served site. The raw geometry, textures, generated scripts and intermediate buffers stay outside the archive.

## One frame later in spring

In the April sun the opening above the pool catches direct light. I repeated the three approaches and added two views across the water, using 12:53 Pacific on April 2. [The first attempt](april.csv) matched three views. At the fourth camera move, the last view across the bay, even the clip matrices differed very slightly. Their largest difference was below 2 × 10⁻¹⁴. I kept the failed comparison.

To separate the timing of the camera from the timing of the browser, I [placed the camera](pin.cjs) inside the page either two or three mirror frames before each reading. Frame 48 stays still as a control. The next four readings are at frames 62, 76, 90 and 104.

| Frames since moving | Half-widths actually sampled at those four readings | Mirror pixels above 1/1024 against the settled view |
| ------------------: | --------------------------------------------------- | --------------------------------------------------: |
|                   2 | 22, 19, 19 and 21 m                                 |                                                   0 |
|                   3 | 28, 21, 21 and 28 m                                 |                                               6,519 |

At two frames all five full images matched exactly. At three frames the moving camera was using the wider shadow coverage designed for a turn. Both offsets matched the bound projection at every reading. The change of map can still change the image, even when the offsets are right. The last clip matrix had the same very small discrepancy in this run. These are WebGL mirror checks. The earlier comparison across both renderers and both seasons stays open.

With `WORK` set to a fresh external path that does not exist yet, and `STUDY` and `NODE_PATH` as above, run the following on the fixed build. The last command writes every row including the failures. Omitting `--diagnostic` there requires every control to match the settled view and fails on this run.

```powershell
node "$env:STUDY/april.cjs"
node "$env:STUDY/pin.cjs"
python "$env:STUDY/spring.py" "$env:WORK" pin2
python "$env:STUDY/spring.py" "$env:WORK" late pin2 pin3 --diagnostic
```

## When the benchmark freezes the sun

The old outside view kept requesting a shadow redraw when the benchmark switched off automatic updates. The [pass counts](outside.csv) show 1,305 draws per frame in the 2048 × 2048 target during that test. Clearing the pending request and leaving automatic updates in charge reduced that count to zero. Both regular views still drew shadows. This corrects the benchmark. Visitors keep the moving sun.

For timing I ran the previous and current versions twice each, reversing the order for the second pair. The previous version ran at 16.3 and 8.8 frames per second. The current one ran at 9.2 and 9.9. The number of sea reflection draws per frame varied from 616 to 1,200. These runs cannot establish a speedup or rule out a slowdown. The next comparison should hold the number of mirror draws fixed.

To repeat, set `COASTAL_VIEWS_URL` to `http://127.0.0.1:8080/`, `COASTAL_VIEWS_AB` to `7cfcd0a74e` and `COASTAL_VIEWS_LIST` to `outside`. Run `node bin/measure_coastal_views.cjs "$env:WORK/compare.json"` with one run of three seconds and `COASTAL_VIEWS_TOGGLES=shadowFrozen`. Run it again with output `same.json`, two runs of six seconds, screenshots off and no toggles. Use `COASTAL_VIEWS_RUNS`, `COASTAL_VIEWS_SECONDS` and `COASTAL_VIEWS_SCREENSHOTS` for those settings. [The check](passes.py) takes the output folder and writes the table.
