# Behind the stair walls

At the gate you can see the sea through the railing. You cannot see the furniture behind the stone on either side of the steps. The renderer still submitted much of that furniture twice. It first drew the opaque surfaces needed for refraction, then drew them again for the main view.

![Looking across the entrance court and down the stairs, with the transparent canopy above and the sea still visible through the rail.](gate.png)

## What counts as hidden

Take a triangle from a solid wall that is actually in the primary camera's opaque draw list. Imagine three planes, each running from the eye through one edge. A mesh can be skipped only when its entire world bounding box lies on the far side of the stone and inside all three edge planes. We leave 8 cm of clearance at each plane. A doorway, a sliver past the edge or a triangle crossing the near plane keeps the draw.

The [filter](../../../../assets/js/home-scene/entrance-cull.mjs) runs after the sun shadow and only for the main Photoreal camera above the stairs. The sea mirror and other cameras keep their own lists. Objects stay in the house, available for picking, walking and casting shadows. The check uses the submitted triangle indices and world transforms. If the roof lifts and becomes translucent, it loses its ability to hide anything.

The [quality governor](../../../../assets/js/home-scene/quality.mjs) starts with two stone meshes. It counts frames longer than 40 ms where submission took at least 60% of the interval. Each such frame adds one, up to eight. Other frames subtract one. At eight the filter checks three additional meshes, including the roof. At zero it returns to two. This changes neither the pixel budget nor the quality tier.

## What the visitor keeps

The wider test skipped 287, 317 and 433 meshes at the gate, in the garden and above the steps. Those three views each drew the opaque list twice. In the fixed desktop view at the steps, the count fell from 4,066 to 3,200 draws. In the narrow view below it fell from 3,563 to 2,787.

![The upper flight in a 390-pixel browser. Stone, glass, planting and the view through the stair opening remain in place.](steps.png)

Eight fixed views at each width, four frames apiece. The order was off, wider check, wider check, off. The largest difference in any RGB channel was one level out of 255, including the repeated controls. Looking back out from the gate and standing on the lower landing left the full list alone. A moving scene can still update other passes between captures, so the [results](results.json) keep the counts for every frame. An exploratory garden pair caught a model arriving even between the two controls. We waited for the room stream and drew six settling frames at each position for the comparison above.

## Timing the work

Two fresh Chromium runs on the RTX 3080 Ti with ANGLE D3D11. The camera stayed put while the scene ran at 1440 × 900, standard quality, with the Lizard and the October 23 clock held at 1 pm Pacific. The 384 × 384 sea mirror was active at both outdoor stations. It was already inactive on the steps in all three conditions.

| Run and view | Median submission, full / two / automatic (ms) | Mean frame interval, full / two / automatic (ms) |
| ------------ | ---------------------------------------------: | -----------------------------------------------: |
| 1 · Gate     |                                   49 / 46 / 45 |                            57.72 / 55.23 / 54.12 |
| 2 · Gate     |                                 54 / 54 / 53.5 |                            63.25 / 66.77 / 64.03 |
| 1 · Garden   |                                 48 / 44.5 / 43 |                            57.27 / 52.84 / 51.69 |
| 2 · Garden   |                                   49 / 46 / 45 |                            61.77 / 55.19 / 53.31 |
| 1 · Steps    |                                   48 / 45 / 43 |                            61.19 / 55.48 / 49.28 |
| 2 · Steps    |                                   50 / 48 / 46 |                            63.25 / 58.98 / 54.50 |

Each view alternated three conditions in twelve blocks of twenty frames. The second run reversed the starting order. Each block leaves out its first four frames, giving 64 measured frames per condition, view and run. Automatic used the wider check in all 384 of its measured frames. Compared with the full list, both repeats got faster in the garden and on the steps. The gate itself was mixed. The second repeat averaged 0.78 ms slower even though the median submission fell by 0.5 ms. These moving frames still take too long. The narrow captures use the same PC and say nothing about a phone's frame rate.

In the second run we also alternated checks of the cached shadow against a full redraw. At the two outdoor stations every texel matched. On the steps the two controls differed in one texel each, and the two filtered checks in two and zero, out of 4,194,304. The first run checked only the filtered path and found zero differences at all three stations.

## Repeat

Start the local site on port 8080. Run from the repository root. The [probe](gate.cjs) loads local scene modules, applies the same avatar and fixes resolution for the timing comparison. It controls which filter the main camera asks for. It never substitutes a wall or removes a model. The [comparison](compare.py) checks pose, quality, resolution, loading and pixel differences. Repeating the current probe includes both shadow controls in both runs.

```powershell
$job = "artwork/concepts/coastal-home/2026-12-25-gate-cost"
foreach ($name in "matched2","matched3","still-desktop","still-phone") {
  node "$job/gate.cjs" $name
  if ($LASTEXITCODE) { throw $name }
}
python "$job/compare.py"
npx.cmd prettier --write "$job/results.json"
```

Raw frames, logs, profiles and exploratory scripts stay on this PC in `C:/dev/site-takeover-worktrees/tools/out/2026-12-25-gate-cost/`. The larger [entrance investigation](../2026-12-25-gate-draw/README.md) explains the lighting work that preceded this check.
