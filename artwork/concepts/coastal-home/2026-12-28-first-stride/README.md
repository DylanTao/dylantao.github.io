# A room arrived earlier. Could I walk sooner?

December 28, 2026 · [W2](../../../../docs/todo.md#w2-speed) · local main at `4f1c02567`

At the gate I pressed Walk as soon as I could. In each of the three visits to the current house, nine textures in the listening room were still waiting to upload after the driver finished the batch. By the time the last one arrived the other rooms were already fading in. The listening room had to wait its turn.

I tried starting the copies while the driver was preparing the rooms. The bar appeared with the other furniture. In all three pairs I still got to the first step sooner with the current site.

| Order         | Walk, current / trial | Full screen to step, current / trial | Bar after batch, current / trial | Longest moving frame, current / trial |
| ------------- | --------------------: | -----------------------------------: | -------------------------------: | ------------------------------------: |
| Current first |         5,765 / 7,058 |                        7,116 / 8,476 |                        967 / 168 |                             234 / 280 |
| Trial first   |         6,857 / 7,714 |                        8,145 / 9,039 |                        954 / 172 |                             343 / 290 |
| Current first |         6,965 / 7,025 |                        8,838 / 8,291 |                        934 / 123 |                             363 / 268 |

All times in milliseconds. Walk starts at the request for the click and ends with walking enabled. The bar interval runs from the batch of eleven details completing to the bar attaching to the scene. The last column uses the scene's rolling 120 moving frames. The longest frame improved in two pairs. The full-screen clock reversed in the final pair.

## The next wait

![Six visits to the entrance stair. The handrail and the first lit tread stay in place. The walker stops at slightly different points.](walks.webp)

The same 1.38 seconds holding W carried me 2.62 to 3.09 metres. Each walk had all eleven arrivals, a moving 640 × 360 reflection, the same lizard and zero repeated program links. The route used local Chromium at 1920 × 1080 on the RTX 3080 Ti, with the date fixed at 1 pm in the scene. The [probe](walk.cjs) reads the current scene modules locally, records the time of each submission and leaves motion on. The commands below recreate both timings at this revision.

In the current house about 1.1 to 2.3 seconds passed between the last attachment and walking. Time the collision field and the pending camera move separately before changing either. The extra copies stay in the experiment.

I also ran one separate trial overlapping the finish uploads with their own driver wait. It took 6,723 ms from Walk and missed the room reveal again. The two groups of finishes had 28 and two materials. Every material had exactly one receiver, so grouping several meshes with the same material would have saved no calls on this route.

The local `2026-12-28-first-stride` archive holds the seven visits, controller variants and original frames.

From the repo root with the site on port 8080, run one browser at a time. `walk.cjs` lives beside this note.

```powershell
$experiment = "artwork/concepts/coastal-home/2026-12-28-first-stride"
$env:OUT = ".jekyll-cache/visual-qa/walk-pairs"
python "$experiment/maps.py"
foreach ($name in "current-1","maps-1","maps-2","current-2","current-3","maps-3") {
  node "$experiment/walk.cjs" $name ($name.Split("-")[0])
  if ($LASTEXITCODE) { throw "Walk failed" }
}
python "$experiment/stats.py"
```
