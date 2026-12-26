# The wave at the edge of the sand

December 25, 2026 · W2 · [Lighting at the entrance](../2026-12-25-gate-draw/README.md)

![Depth, foam and moisture at a point on the beach from four to twenty seconds. The largest crest arrives a little after eight seconds. Moisture lingers after the foam is gone.](wave.svg)

Follow one patch of sand, three quarters of a metre inland from the beach contour. A little water reaches it after five seconds. A larger wave breaks at eight. The foam fades well before the sand dries. The top line measures water depth. The two lower lines are the model’s foam and moisture values, both on a scale from zero to one.

The [drawing](wave.mjs) uses the full grid, lane 18 and cell 46, counting from zero. It samples the published state of the solver at every upload with a steady 1.3 m/s wind. The profile and tide pools come from the house manifest. The replay leaves out the extra rock elevations that the live house reads from its depth map.

## What the beach needs from the sea

At each step, 58 strips of sand used to ask for the whole ocean surface at the seaward end. Only the vertical displacement entered the simulation. The boundary now samples that height directly. Each wave keeps its direction, phase and wind response, with the filter for the 1.1 m footprint computed once. The solver keeps all 84 steps per second. It reuses the three rates at which foam and moisture fade, and skips the friction calculation on dry or closed cells.

## Checking the change

The [replay](replay.cjs) compares the prior solver from `e089b433f` and the full wave sampler with the new pair. It varies the wind and advances the two clocks together, including pauses and a six-second jump. All four channels matched bit for bit at the start and after each of 360 calls on each grid. That covers 7,578,112 comparisons, including repeated states between uploads.

The [timings](results.json) use a separate steady wind and four runs per version in Chromium on the Windows desktop. The table gives median elapsed milliseconds. Each rebuild includes 4.5 seconds of wave history. The next eight seconds advance in 240 calls.

| Grid             | Rebuild before | Rebuild after | Eight seconds before | Eight seconds after |
| ---------------- | -------------: | ------------: | -------------------: | ------------------: |
| Full, 58 × 60    |          96.15 |         76.80 |               170.45 |              139.85 |
| Compact, 34 × 52 |          54.80 |         49.40 |               103.95 |               89.65 |

These measurements isolate the solver. They leave the whole scene’s frame rate and physical phone performance open.

In four visits to the rendered house the study and 160 m view matched exactly. One of the two exterior comparisons differed by one channel step at one pixel out of 251,790. Two captures of the previous exterior differed by the same amount at seven pixels, and two of the current version at six pixels. All twelve comparisons passed pixelmatch at 0.1.

## Repeating the check

With the Docker site running on port 8080, run the following from the checkout. The replay reads the current wave module and the surf module served by Docker. The full sampler and the wave coefficients are unchanged in this comparison.

```powershell
$job = "artwork/concepts/coastal-home/2026-12-25-surf-work"
node "$job/replay.cjs"
node "$job/wave.mjs"
$env:COASTAL_STILLS_URL = "http://127.0.0.1:8080/"
$env:COASTAL_STILLS_AB = "e089b433f"
node bin/compare_coastal_stills.cjs ".jekyll-cache/visual-qa/shore-dec25/stills"
```

The original frames, first shorter plot and both timing runs stay at `C:/dev/site-takeover-worktrees/tools/out/2026-12-25-coffee-light/shore-dec25/`.
