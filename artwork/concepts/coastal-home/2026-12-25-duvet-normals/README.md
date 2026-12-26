# Faster lighting updates for the sleeping duvet

December 25, 2026 · Y17 · [Initial browser profile](../2026-12-25-duvet-profile/README.md)

**Keep the live cloth and update its normals from the packed arrays.** On this desktop the mean cost of updating the whole cover fell by 0.797 ms, about 59%. The fitted drape, breath, cloth solver, chest tracking and room visibility checks stay as they were. Each frame still uses every face of the moving duvet.

| Browser measurements in ms per update | Updates | Normals mean | Normals p95 | Cover mean | Cover median | Cover p95 |
| ------------------------------------- | ------: | -----------: | ----------: | ---------: | -----------: | --------: |
| Three.js                              |     707 |        0.946 |         1.3 |      1.340 |          1.3 |       1.9 |
| Packed arrays                         |     703 |        0.147 |         0.3 |      0.543 |          0.5 |       0.9 |

The packed pass reads the existing position, normal and index buffers. It uses Three’s face order, cross product, Float32 accumulation and normalization, including zero-length normals. Unexpected layouts fall back to the geometry method. The compiled bedding module grew from 1,077 to 1,446 bytes at gzip level 8. It adds no requests.

## What stayed the same

The [native tests](../../../../test/duvet-normals.test.mjs) compare all five fitted covers with the shipped Three.js implementation. They check the initial surface, seven breathing poses, a paused step and the reset. The maximum absolute difference was **zero**, including for the separate indexed examples with isolated vertices and degenerate faces. The browser also compared the active cover against Three after every window and after switching to reduced motion.

![Identical direct WebGL render of the sleeping Lizard](sleep.png)

The browser drew the bedroom twice in one task using the same camera, lights and scene. Only the normal calculation changed. Both 544 × 460 renders had the same PNG digest and **zero different RGBA pixels**. These direct draws bypass the temporal filter so it cannot contribute history from a previous frame. They check this bedroom view. Other looks, lighting conditions and devices were outside the comparison.

## How to read the measurements

The [browser comparison](compare.cjs) used the production compiler, Chromium 145, an i7-12700K and an RTX 3080 Ti with ANGLE D3D11 on Windows. The same 1440 × 1000 page showed the sleeping Lizard at 05:00 Pacific. After warming each method for 2.5 seconds, the probe alternated eight four-second windows in the order A B B A B A A B. A calls Three.js and B reads the packed arrays. Both branches use the same timer hooks and actual cloth updates. The [summary](summary.json) includes each window and the [samples](samples.csv) include both warmups.

Every packed window had a lower mean than every Three.js window. The desktop was shared, and timing includes ordinary scheduling variation. Timers around synchronous JavaScript resolve roughly 0.1 ms. Means are pooled over updates. The normal timer is inside the cover timer. The comparison excludes GPU uploads, draws and frame pacing. It cannot predict an FPS gain.

## Repeat

Run from the site root with the compiled site on port 8080. The script measures the module on the server under `transfer.served`. For the earlier transfer size use a server on revision `30376baa4`. Both timed branches always use the same local candidate.

```powershell
$job = "artwork/concepts/coastal-home/2026-12-25-duvet-normals"
$out = ".jekyll-cache/visual-qa/duvet"
New-Item -ItemType Directory -Force -Path $out | Out-Null
bundle exec ruby -rjekyll -r./_plugins/site_module_assets -e "File.binwrite(ARGV[0],SiruiSite::ModuleAssets.compile(File.read(ARGV[1], encoding: 'UTF-8')))" "$out/normals.mjs" "assets/js/home-scene/bedding-breath.mjs"
node "$job/compare.cjs"
node "$job/summarize.cjs"
node --test test/duvet-normals.test.mjs test/duvet-solver.test.mjs test/bedding-breath.test.mjs test/static-light-cache.test.mjs
```
