# What a frame of the 3D home costs (December 6, 2026)

**What was being decided.** Sirui, December 6: "seem to be siome perfoamnce issue even on my 3080ti gpu pc ... optmized at all level of hardsware". The first step was to measure, per frame, where the time went at four stations a visitor reaches: the homepage card, the full-screen orbit, walking at the clifftop entrance and walking on the upper floor. A harness counted draw calls, triangles, script time, every WebGL call and the frame rate, twice for each build.

**The pictures.** The plot is drawn from the measurement logs; the table beside it is the same data, one row per run.

![Script time and uniform uploads per frame, before and after](frame-cost.webp)

![The four stations, as the harness saw them](stations.webp)

[The measurements, 40 rows](measurements.csv): build (`A-root` is main before, `A-uc` the uniform cache alone, `A-wl` and `A-wlr` the wildlife cadence, `A-work` all of them), run, station, draws, triangles, script ms (median and 90th percentile), `uniform3fv` calls, frames per second, median frame ms, wildlife ms.

**What was learned.** The frame was bound by the CPU, not the GPU: at the clifftop entrance about 3,500 draw calls and 33,000 to 37,700 `uniform3fv` calls a frame, because three.js r164 re-sends every uniform array on each material refresh and every mesh here has its own material. A per-location cache cut the uniform calls by six to eight times at every station, unseen wildlife was set to act less often, and the contact prepass walked the scene once instead of three times. Script time fell (56 to 34 ms at the card, 39 to 24 ms upstairs), but the entrance walk stayed under 10 frames a second in this harness, because its draw count did not change. Resolution cannot help a frame bound like this, which is why the governor had no lever. The numbers are noisy (the PC was shared; the grey lines show both runs) and were not repeated on a quiet machine. Still open as W2: see [docs/performance-notes.md](../../../../docs/performance-notes.md).

Merged in `6c37d343d` (built on `work/scene-speed-20261206`). Full-size originals: `C:/dev/site-takeover-worktrees/tools/out/scene-speed/` (`runs/*.log` and their screenshots, `stills/` sheets, two CPU profiles `*.cpuprofile`, the harness in `tool/`, `suite.sh`, `table.py`). Plot and table remade on December 8 by `C:/dev/site-takeover-worktrees/tools/out/design-journal/scripts/plot_scene_speed.py` and `scene_speed_csv.py`.
