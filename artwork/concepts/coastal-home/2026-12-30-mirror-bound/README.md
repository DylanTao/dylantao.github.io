# The cost of the low mirror

Holding the sea reflection saved a median of **17.5 to 18.5 ms** at the low crossing. It also changed the finished image by up to **12 channel levels**. Keep the existing WebGL renderer and its 90 ms reuse limit. Stop this shortcut at 1440p.

![Synchronized draws in two orders and a separate animated run. The moving view reused the mirror three times.](time.png)

The [follow-up](light/README.md) traces the change to the fabric shadow and repeats the image comparison after the repair. The times below describe the earlier renderer.

## Fixed camera

I used the [original crossing camera](../2026-12-29-reflected/frames.cjs) at (5.8, −5.8, −36.7), facing (2, −4.8, −12), in the full realistic scene at 16:15 Pacific. The 2560 × 1440 canvas used an 853 × 480 mirror on the RTX 3080 Ti. I held the resolution factor at one, disabled temporal accumulation and set the surf clock to three seconds with reduced motion.

A draws the original mirror every frame. B skips the entire update only with matching camera object, matrices, layers, dimensions, target and generation. This gives an optimistic bound on removing a redraw. It assumes a free image in the same WebGL context. No WebGPU rendering or transfer occurs.

Each order had eight warmups and twelve four-frame blocks. Synchronized time runs from the controller’s draw reset through the main scene, finish and a one-pixel readback. Device time comes from non-disjoint timer queries. The intervals exclude animation work preceding reset and do not measure presentation.

| Order | A synchronized median / p95, ms | B synchronized |      A device |      B device |
| ----- | ------------------------------: | -------------: | ------------: | ------------: |
| ABBA  |                       61.5 / 75 |        44 / 50 | 54.89 / 66.38 | 36.54 / 42.88 |
| BAAB  |                       60.5 / 69 |        42 / 46 | 53.31 / 64.01 | 34.59 / 40.25 |

The proposed gate required at least 1 ms and 5% lower median in each order, no p95 regression, identical coverage and no channel error above two display levels. Both timing orders passed. Each saved 1,409 draws. The [image checks](checks.csv) failed. Four additional frames followed each order in ABBA sequence. Against the first redraw, both held frames had identical mirror colour and depth bits but 966 to 970 changed display channels. Repeat redraws differed by at most one display level. The HDR checks count raw half-float bit patterns, so their peak is an integer encoding difference. Main coverage was not independently certified after the colour failure.

The [window comparison](probe/README.md) locates the change on three narrow strips of fabric.

## Ordinary motion

I restored motion and left the production mirror timing decision intact, keeping the same camera, fixed resolution and disabled temporal accumulation. After eight warmup frames, the next 64 frames ran without a synchronous readback. Median interval between draw starts was 108.5 ms and p95 was 151 ms. Only three frames reused the mirror. This single cadence trace cannot establish a visitor frame rate improvement.

## Reproduce

Run `python report.py` here to check [the records](timing.csv). Use `python plot.py` with Matplotlib for the figure. To capture again, use Chromium Playwright, the site root and the local port 8080 serve. [Inputs](inputs.json) include the browser and source hashes.

```powershell
$env:STUDY=(Resolve-Path artwork/concepts/coastal-home/2026-12-30-mirror-bound).Path
$env:NODE_PATH=(Resolve-Path node_modules).Path
$env:WORK=(New-Item -ItemType Directory -Path (Join-Path $env:TEMP ("mirror-"+[guid]::NewGuid()))).FullName
$env:OUT="$env:WORK/measurement"
node "$env:STUDY/prepare.cjs"
node "$env:WORK/run.cjs"
python "$env:STUDY/report.py" "$env:OUT/captures"
```
