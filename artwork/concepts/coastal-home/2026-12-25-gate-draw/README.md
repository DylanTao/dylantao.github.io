# Lighting updates at the entrance

December 25, 2026 · W2 and Y19 · [First reflection](../2026-12-25-gate/README.md)

The first walk is expensive even once the sea lion shader is ready. The exploratory capture counted 37,335 calls drawing standard and non-refracting physical materials into 1440-pixel targets in 15 frames after the walk. Several passes can share the same width. Each material update was asking the uniform cache to compare entire lighting arrays, even if hundreds of draws in a row used the same lights.

The two owners of these arrays now assign a fresh revision after they write the installation lights or the static field. The WebGL cache can recognize the last revision at each uniform location. A different revision still takes the regular float comparison, including after changing packs or relighting. Unregistered buffers like Three’s matrix scratch space keep their existing element comparisons. An owner that adds another write to a registered array must mark the new revision too.

## CPU sampling

Fresh Chromium processes with the Lizard, Photoreal and a 1440 × 900 viewport on the RTX 3080 Ti through ANGLE/D3D11. The [probe](probe.cjs) follows the [earlier walk](../2026-12-25-gate/README.md#repeating-the-check). It opens Main entrance in full screen, enters Walk immediately, steps forward and waits 4.6 s. Every visit crossed the gate into the garden and used the requested 384 × 384 mirror. All times are milliseconds.

| Visit in order      | Uniform cache self samples / all | Share | Median frame | Median submission |
| ------------------- | -------------------------------: | ----: | -----------: | ----------------: |
| Exploratory control |                      451 / 7,761 | 5.81% |           90 |                78 |
| Revision 1          |                      218 / 7,075 | 3.08% |           90 |                82 |
| Control 1           |                      437 / 7,138 | 6.12% |          104 |                90 |
| Revision 2          |                      183 / 6,228 | 2.94% |          166 |               126 |
| Control 2           |                      372 / 6,080 | 6.12% |          138 |               117 |

The cache took about half its former share of profiler samples in the matched visits. Frame times went both ways. Keep this as a local CPU saving. It does not establish a higher frame rate or address the long gap at the gate. The PC was shared, and a test run overlapped part of the slower second pair.

[Results](results.json) include the controller’s rolling frame window, raw CPU sample counts and draw calls grouped by render target width. The CPU profile spans the full-screen action through the end of observation. Its denominator includes idle samples. Only the top stack entry counts towards the cache. These are instrumented visits with GL timers and per-draw hooks. The probe counts 15 controller frame ends after W is released. The exploratory visit collected extra per-material labels only at width zero. Both matched pairs did so at width 1440. A next step is to separate the regular and transmission draws at that width before changing either.

## Checking the light

The base, work, work, base stills captured the study, the outside view and the coast at 160 m. Every comparison matched exactly, including repeated versions. There were no page errors. This test used the same existing baked transport for both versions. Integration needs a fresh cache signature for the two changed lighting sources.

Tests exercise the shader’s fallback sky changing and returning to its original value, the evening festoon switching off at noon, multiple materials sharing one location, switching light packs and shared data at different locations.

## Repeat from the site root

Use the local Docker site with scene modules routed from this checkout. The control imports the three changed modules from `70b197adc`.

```powershell
$job = "artwork/concepts/coastal-home/2026-12-25-gate-draw"
$env:VISUAL_BASE_URL = "http://127.0.0.1:8080"
foreach ($name in "profile1","profile2","profile-base2","profile3","profile-base3") {
  node "$job/probe.cjs" $name
}
python "$job/summary.py"
$env:COASTAL_STILLS_URL = "$env:VISUAL_BASE_URL/"
$env:COASTAL_STILLS_AB = "70b197adc"
node bin/compare_coastal_stills.cjs ".jekyll-cache/visual-qa/gate-draw/stills"
```

Raw profile and comparison files are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-25-coffee-light/gate-draw-1225/visual-qa/`.
