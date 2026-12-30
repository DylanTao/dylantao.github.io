# Two bottles look out to sea

The [previous shore test](../2026-12-30-joined-shore/README.md) missed one pixel in the window. I could reproduce it with the same local blend on the updated cliff. It disappears when the water calculated in WebGPU goes through the real transmission pass. The amber bottle accounts for the miss. An olive bottle explains a smaller change one pixel up and to the right.

![The low crossing and three response grids. Removing either bottle leaves just the other sample.](bottles.png)

## Following the light

The experiment uses the [same reflection shader](../2026-12-30-joined-shore/join.wgsl), cameras and two wave times. WebGL supplies the wave geometry, normal field, lighting terms and the planar mirror. WebGPU recomputes the water colour for every water fragment, including portions hidden from the main camera. It receives no completed image, reference water colour, local black or white probe, correction mask or fitted coefficient.

[The browser experiment](prepare.cjs) inserts that [computed sheet](inject.txt) into both ocean draws. The first draw enters Three’s actual four-sample transmission buffer. Three resolves it, builds its filtered levels and draws the scene with refractive materials. The second draw puts the same water on screen. Both targets were 640 × 360. The original scene controls and the complete output were read independently before post-processing.

I removed the reflected light from the water supplied to **one draw at a time**. Changing the main draw left every pixel outside the projected water sheet untouched. Changing the transmission input alone altered two pixels outside that sheet. I then omitted each of the 17 transmitting objects individually and repeated that test.

| Crossing, coordinates from lower left | Peak absolute linear change | Which omission removes it |
| ------------------------------------- | --------------------------: | ------------------------- |
| (306, 241)                            |                    0.003371 | Amber bottle              |
| (307, 242)                            |                    0.000907 | Olive bottle              |

Only these two omissions reduced the count. The closer view showed no such response. These tests establish that the transmission pass carries light from another part of the image. They do not recover the exact filter footprint.

## Checking both views

[The measurements](samples.csv) retain the previous 1/1024 maximum absolute scene-linear channel tolerance and require exact depth. With the local blend there was one crossing miss at 0.001316. With the full transmission path all **460,800 pixels** passed. Peak differences were 0.0001263 at the crossing and 0.0000569 near the shore. The complete depth fields, original before and after controls, and repeated candidate images matched exactly.

[The first attempt](unstable.csv) advanced during the asynchronous handoff. Even the two native controls disagreed at 2,185 crossing pixels above tolerance. I excluded that run and repeated with 64 settling frames per pose and animation callbacks held during measurement. No thresholds changed.

This is a hybrid test on one RTX 3080 Ti. The glass shader, refraction lookup, visibility, multisample resolve and mip generation still run in WebGL. Reading water back from WebGPU and uploading it to WebGL is a diagnostic step. No conclusion about transfer time, native WebGPU transmission, final display or full-frame speed follows.

## Reproduce

Run `python verify.py --strict` to check the archived results. For a fresh run use the site root, matching ledge and curtain changes, local port 8080, Chromium Playwright, Node, NumPy and Matplotlib. The [camera and pass log](frames.json) includes the observed delivery counts. Use a fresh external folder.

```powershell
$env:STUDY=(Resolve-Path artwork/concepts/coastal-home/2026-12-30-shore-glass).Path
$env:SHORE=(Resolve-Path artwork/concepts/coastal-home/2026-12-30-joined-shore).Path
$env:NODE_PATH=(Resolve-Path node_modules).Path
$env:WORK=(New-Item -ItemType Directory -Path (Join-Path $env:TEMP ("transmission-"+[guid]::NewGuid()))).FullName
$env:OUT="$env:WORK/run"
$source=curl.exe -fsS http://127.0.0.1:8080/assets/js/home-scene/realism.mjs
if (-not ($source -join '').Contains('float ledge')) { throw 'Updated cliff shader missing' }
node "$env:STUDY/prepare.cjs"
node "$env:WORK/through.cjs"
python "$env:STUDY/measure.py" "$env:OUT/captures"
python "$env:STUDY/verify.py" "$env:OUT/captures" --strict
python "$env:STUDY/plot.py" "$env:OUT/captures"
```
