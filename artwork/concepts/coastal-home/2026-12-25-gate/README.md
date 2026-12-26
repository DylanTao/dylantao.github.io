# The first reflection at the clifftop entrance

December 25, 2026 · W2 and Y19 · [Earlier immediate walk](../2026-12-24-room-views/README.md#the-first-steps-past-the-gate)

Opening Main entrance can ask the sea mirror to draw the animals before the driver has finished their shaders. A trace caught Chromium waiting 283 ms for the California sea lion coat in that first 384-pixel pass. Even from this high up, wildlife by the water can hold up the view.

The delayed wildlife load now queues the animals’ programs against the mirror’s actual target, camera, lights and tone mapping. It does this when all eight models are installed and only with `KHR_parallel_shader_compile`. It issues no draw and does not wait for compilation to finish. It restores the previous target and tone mapping even on failure. The ordinary synchronous path stays unchanged on other drivers.

## Does the mirror use the requested resolution?

An integration check found that the controller and the ocean had requested different versioned URLs for the same module. Each copy held a separate mirror size. The controller now gets the setter from the same environment module that creates the mirror. The three other repeated imports in the controller graph (camera, curtain rig and animal motion) use their existing shared URLs. [A graph test](../../../../test/coastal-module-custody.test.mjs) checks all reachable local module imports for conflicting URLs.

At 1440 × 900 the standard tier asked for the default square target. A separate [1920 × 1080 repeat](full-hd.json) exercised the wider target. All four visits drew at the requested 640 × 360 with the reflection active and reached the garden. This repeat checked the shared setter before cleaning up the three unrelated duplicate imports. The first column below is the order of the visits. Times are milliseconds.

| Visit      | End z, m | Draws | Largest submission | Longest frame | Longest animation callback interval |
| ---------- | -------: | ----: | -----------------: | ------------: | ----------------------------------: |
| Control 1  |   31.474 | 3,410 |                521 |           582 |                                 694 |
| Prepared 1 |   31.545 | 3,416 |                407 |           762 |                                 632 |
| Prepared 2 |   31.648 | 3,421 |                325 |           389 |                                 537 |
| Control 2  |   31.535 | 3,415 |                620 |           688 |                                 830 |

The longest submissions fell on both prepared visits. The controller still saw a 762 ms interval on one. Frame pacing is unresolved. The controller keeps a rolling sample that starts before the animation callback trace, so their maxima need not match.

## Checking the delivered scene

[The gate at dusk](gate-at-dusk.png) was captured at 1920 × 1080 after the import cleanup and lighting bake. In the root Docker preview, open the realistic scene, enter full screen and choose Main entrance. This check used the served scripts without intercepting the module requests. In the observed request log each of 166 scene module paths had one URL. The requested and drawn mirror both measured 640 × 360, with 16 captures by the sample. No page error was reported. A separate four-width check found no page overflow. Drag and zoom changed 63.6% and 38.8% of the captured pixels at the desktop size.

At 6:02 pm the stair light reads from the landing but the upper leaves and canopy edges merge into silhouettes. Use this view for the next grazing light study. Preserve the warm descent and check the opening in daylight as well.

## Original 1440 × 900 walks

This first experiment preceded the shared setter repair. It did not record mirror dimensions. Use the full HD repeat above to judge the result at a verified target size.

Each row is a fresh Chromium process on the same Windows PC with an RTX 3080 Ti through ANGLE/D3D11. In order, two visits use the old modules and two use the new ones. The outer two visits are the controls. The times in the last four columns come from the controller’s most recent moving frames, up to 120 per visit. All times are milliseconds. Walk starts at the command and ends when the scene reports walking.

| Visit      | Ready | Walk | Distance, m | Last draws | Median frame | p95 frame | Longest frame | Longest submission |
| ---------- | ----: | ---: | ----------: | ---------: | -----------: | --------: | ------------: | -----------------: |
| Control 1  | 26117 | 3048 |        2.99 |       3396 |           96 |       327 |           817 |                781 |
| Prepared 1 | 26823 | 2231 |        2.99 |       3394 |          102 |       283 |           674 |                441 |
| Prepared 2 | 25609 | 1967 |        2.85 |       3405 |           85 |       282 |           390 |                339 |
| Control 2  | 25756 | 2454 |        2.68 |       3066 |          152 |       310 |           713 |                637 |

All four walks crossed into the garden at z < 32.21 m. The smaller peak submission in both prepared visits supports keeping the change. The first prepared walk still had a **674 ms gap** in the controller’s sample. Draw counts and median intervals varied in both directions. Two visits per arm on a shared machine cannot establish a general frame rate or load time improvement.

The [measurements](results.json) keep the controller’s moving window separate from the browser’s frame callbacks between full screen and the end of the walk. The latter can include time outside the scene callback. During that interval the longest callback gaps were 839 and 892 ms for the controls, 452 and 414 ms for the candidate.

## What the profiler found

Two more visits used CPU sampling, timers around the controller’s phases, and WebGL call timings. On the control visit the longest mirror phase took 422 ms including the 283 ms coat wait. With the early submission the longest mirror phase took 131 ms. No call to read a program log in the mirror exceeded 30 ms in that visit. The phase includes interior reflections. The trace labels identify a render target by its width and the mesh and material being submitted. Calls outside a draw can retain the preceding mesh label.

In both samples, roughly half the CPU samples included Three’s renderer. About 15% included a wildlife update. These percentages include idle time in the denominator and nested calls can overlap. A CPU sample around a GL call can include driver waits. The traces do not measure GPU execution. The first trace of the candidate preceded the final import version labels and the guard for non-deferred loaders. Both variants here used the deferred loader.

The preparation can allocate the mirror target early, even if the visitor stays indoors. At its initial 384 × 384, half-float color and 32-bit depth take about 1.69 MiB before driver overhead. The work is off the critical path to the first picture but can still compete with later work. In the first experiment the three compiled modules together grew from 28,079 to 28,169 bytes at gzip level six.

## Repeating the check

The [probe](probe.cjs) uses the existing Docker site with the local scene modules supplied by Playwright. It fixes the Lizard, the realistic look, October 23 at 13:00 Pacific and a 1440 × 900 viewport. It allows the first room 1.5 seconds to settle. It then opens full screen, Main entrance and Walk in order with no extra waits between actions, holds W for 1.38 s and observes for 4.6 s. Actual key-hold time can be longer while the main thread is busy. The four timing visits omit the CPU profiler, stage marks and GL hooks.

```powershell
$job = "artwork/concepts/coastal-home/2026-12-25-gate"
$env:VISUAL_BASE_URL = "http://127.0.0.1:8080"
foreach ($name in "profile-base","profile-warm","base1","warm1","warm2","base2","wide-base1","wide-warm1","wide-warm2","wide-base2","screens") {
  node "$job/probe.cjs" $name
}
python "$job/summary.py"
python "$job/summary.py" wide-base1 wide-warm1 wide-warm2 wide-base2
$env:COASTAL_STILLS_URL = "$env:VISUAL_BASE_URL/"
$env:COASTAL_STILLS_AB = "d1d166710"
node bin/compare_coastal_stills.cjs ".jekyll-cache/visual-qa/gate/stills"
```

The [summary](summary.py) reads the JSON and CPU profiles under `.jekyll-cache/visual-qa/gate/`. Files marked `base` use the controller and three scene modules from `d1d166710`. The [responsive check](screens.cjs) uses a separate reduced-motion visit.

The four still captures reported no page errors. The study and the coast at 160 m matched exactly in both pairs. In the outside view one pair and the two prepared repeats differed by one channel level at a single pixel. Every pixelmatch comparison passed with zero differences. The desktop browser rendered a nonblank canvas without horizontal overflow at 1440 × 1000, 1280 × 800, 768 × 1024 and 390 × 1000. In the largest viewport, dragging changed 63.6% of the pixels and keyboard zoom changed 38.8%, counting an absolute RGB difference above 36. The responsive check reported no page errors.

Keep W2 and Y19 open. The gate still submits around 3,400 draws in many frames. A useful next measurement separates the cost of the visible surfaces from the transmission pass and measures the remaining wait before the next animation callback. Integrated graphics and physical phones need their own evidence.
