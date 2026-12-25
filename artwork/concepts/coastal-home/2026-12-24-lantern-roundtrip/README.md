# Switch off the lamp

Graphics Lab · December 24, 2026 · [Question 1](../../../../docs/graphics-study-2026-12.md) · 3D-C

The quickest check was to turn the lamp off and look at the card underneath. With paper, the card went black. With the Gaussians, it still caught a pool of light. That happened with the original PLY file too. **Keep the mesh in the house.** The compressed file is useful for teaching where a splat ends and a surface begins.

![The open mesh and two splat files with the same light settings. Only the paper responds to the second light. Both splat files still light the card with the source off.](lighting.webp)

## Separating the encoding from the object

The [teaching fixture](../2026-12-14-splats/README.md) contains a paper shade, seven rings, a top cap and a cord. Its 8,266 ellipsoids store a fixed colour in each direction, with the shading already painted in. The orb adds 1,470. I exported the two objects separately and together, without pruning, and encoded all their attributes with [Niantic SPZ v2.1.0](https://github.com/nianticlabs/spz/tree/2cf0be04d86b5f9632d9073ccbbe3b1e6a609f31). The **file format is version 3**, with 12 fractional position bits, smallest-three rotations and gzip. This is a different test from [quantizing positions alone](../2026-12-24-lantern-precision/README.md).

| Export   | PLY bytes | Gzipped PLY |    SPZ |
| -------- | --------: | ----------: | -----: |
| Lamp     |   562,502 |     210,644 | 62,766 |
| Orb      |   100,374 |      32,999 | 12,958 |
| Together |   662,462 |     243,981 | 75,200 |

The native decoder returned the same records for the two parts and the combined file, byte for byte after removing the PLY headers. The [browser decoder](decode.js) read the SPZ directly. Its largest absolute disagreement with the native decode across all displayed attributes was 0.00000012. Relative to the original pair, the 95th percentile centre error was 0.167 mm and the 95th percentile rotation error was 0.120°. The largest colour error was under one unit on a 0–255 scale.

[Blender](lighting.py) imported all three SPZ files independently. I also extracted the actual lamp from [the upper library](../../../../assets/models/home/room-library-upper.glb). Its 572 triangles include a capped shade, three hoops, the mounting plate and a long cord. For a closer match to the teaching object I made a second control. I removed the 14 lower cap triangles, fitted seven slender hoops and shortened the cord. This open lamp uses 898 triangles. The matching orb uses 960. Both controls keep the [authored profile](../../../../bin/coastal_private_reading.py).

## Where the light lands

The side test adds 5 W to a 3 W line inside the shade. The card test keeps the side light off and switches the line. These values are relative scene-linear luminance in an isolated black room. The card columns report means inside a 40 mm radius and between 160 and 200 mm from its centre.

| Lamp            | Side light response | Centre, off | Centre, on | Outer ring, on |
| --------------- | ------------------: | ----------: | ---------: | -------------: |
| Delivered shape |              0.1352 |           0 |     0.1110 |         0.0896 |
| Open mesh       |              0.1347 |           0 |     0.3035 |         0.0854 |
| PLY             |                   0 |      0.0464 |     0.2434 |         0.0498 |
| SPZ             |                   0 |      0.0463 |     0.2434 |         0.0495 |

Blender 5.3.1, Cycles on two CPU threads, 48 samples, three bounces, seed 13. The [record](record.json) includes the repeat with seed 37. I measured the mean absolute luminance change in a centred 190 × 120 pixel patch of each 320 × 320 side view. The lamp and card use the [earlier study’s](../2026-12-14-lamp/README.md) nine light samples, paper approximation and 80% diffuse card, 340 mm below the collar. The card spans 440 mm in a 192 × 192 frame. The values come from EXRs. The illustration uses one stop less exposure for all panels.

Blender’s default splat material emits light. The [earlier custom material](../2026-12-14-splats/light_check.py) allowed a side light to affect the shade. It still takes a separate decision about how much light should cross the paper. These watts have no calibrated mapping to the house’s analytic source.

## Through the opening

![As the camera passes the orb, it emerges from behind the paper. A close crop of the lower ring shows the smaller clear centre of the two splat versions.](orbit.webp)

The [WebGL2 viewer](viewer.js) projects three scaled axes per Gaussian, truncates the ellipse at three standard deviations and sorts both objects together by centre depth. The mesh uses a depth buffer and simple studio shading. The browser pictures test coverage. The light measurements above use Cycles.

- With the orb directly behind the shade, adding it changed zero pixels in all three views. At −9° yaw and +8° tilt, 2,045 mesh pixels changed, against 2,389 for PLY and 2,398 for SPZ. The cord stayed visible on all 80 sampled rows against the sky.
- Looking straight up, I removed the upper shade to see the backdrop. The 50 mm collar left a clear span of **68 pixels on the mesh, 49 on PLY and 49 on SPZ** at the middle scanline. The soft edges narrow the opening before compression. This span measures image coverage, not a physical diameter. The cut keeps triangles wholly below −109 mm and splats centred below that height.
- In a 49-view sweep in 5° increments, the SPZ differed from PLY at 149–487 pixels per 512 × 512 frame. A second sweep moved those counts by at most two. The eight closer inspection angles are in the record. All counts use a change over eight in any RGB channel before WebP encoding. These fixtures are procedural, so there were no training cameras or inferred hidden faces.

## What reaches the browser

| Pair | Compressed bytes | GPU input bytes | Warm decode median | CPU p95 per draw | GPU median by run |
| ---- | ---------------: | --------------: | -----------------: | ---------------: | ----------------: |
| Mesh |           12,772 |          89,184 |             0.9 ms |           0.1 ms |    0.006–0.037 ms |
| PLY  |          243,981 |         677,920 |             4.6 ms |       2.0–2.1 ms |    0.056–0.215 ms |
| SPZ  |           75,200 |         677,920 |             2.6 ms |       2.0–2.1 ms |    0.056–0.169 ms |

The comparison sends flat triangle corners and material IDs under gzip. The house already has a Draco-compressed room. Both splat paths expand to the same RGBA32F texture and a dynamic index buffer. The counts include texture padding and exclude framebuffers, driver storage and temporary allocations. Peak memory is unknown. The decoder source adds 1,306 gzipped bytes in this lab.

The [test](measure.cjs) starts with bytes in memory. It takes 21 warm decodes and rotates the order of three 90-frame pans, with 12 warm-up frames each. CPU timing includes the sort, which alone took a median 1.5 ms per splat frame. GPU queries sample every sixth frame. Readback stays outside the timed pan. All nine runs had p95 frame intervals of 16.8 ms and no interval over 25 ms. The display cadence hides the extra work.

One Chromium 145.0.7632.6 worker, ANGLE D3D11 on an RTX 3080 Ti, driver 621.47. Whole-device usage was 13% just before the test and 33% afterward. Other applications stayed open. Single first-draw probes include a synchronous readback, use a shared context and exclude shader compilation and network time. They cannot establish cold page startup or phone speed.

The smaller file does help relative to PLY. The open mesh still takes less space, avoids the per-frame sort and responds to the light. Revisit this fixture if a relightable material passes both switch tests and the cost comparison. No new code or downloads reach visitors.

## Reproduce

The study started on [767466d86](https://github.com/DylanTao/dylantao.github.io/commit/767466d86618abf90c6ac96bf568965684509c24) on branch `work/lamp-1224`. Use an unmodified checkout of the [MIT-licensed SPZ source](https://github.com/nianticlabs/spz/blob/v2.1.0/LICENSE) at the revision above. Set `SPZ_SRC` to its root. Only the [driver](roundtrip.cpp) is included here. The recorded run used GCC 13.2 with zlib, Node 24.13, the repository’s Playwright Chromium and Blender 5.3.1.

```powershell
$kit = "artwork/concepts/coastal-home/2026-12-24-lantern-roundtrip"
$out = ".jekyll-cache/visual-qa/lantern-roundtrip"
$cc = Join-Path $env:SPZ_SRC "src/cc"
New-Item -ItemType Directory -Force -Path $out | Out-Null
g++.exe -std=gnu++17 -O2 "-I$cc" "$kit/roundtrip.cpp" "$cc/load-spz.cc" "$cc/splat-types.cc" -lz -o "$out/roundtrip.exe"
node "$kit/prepare.cjs"
blender --background --factory-startup --threads 2 --python-exit-code 1 --python "$kit/lighting.py"
blender --background --factory-startup --threads 2 --python-exit-code 1 --python "$kit/lighting.py" -- --repeat
node "$kit/measure.cjs"
node "$kit/measure.cjs" --stills
node "$kit/record.cjs"
```

[The exporter](prepare.cjs) uses the original lab’s default 34° orb position. The [last command](record.cjs) writes both plates and `record.json` under `$out`. The desktop archive is `C:/dev/site-takeover-worktrees/tools/out/20261224-house/lantern-roundtrip/`. It includes raw timings, the full-size frames, and the earlier partial-triangle cut. Keeping all three vertices below the cut repaired its outside edge without changing the centre measurement.
