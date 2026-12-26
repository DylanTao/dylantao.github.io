# Where the sleeping duvet spends time

December 25, 2026 · Y17 · [Earlier cloth study](../2026-12-24-cloth-cost/README.md)

**Keep the fitted cover live. Test a cheaper way to update its surface normals first.** A loop of baked positions would still need normals for the folds to catch the light. Baking both would add data for every fitted character. The live solver already follows chest position, contact with the bed and changes of occupant.

![The occupied bedroom during the first run](sleep.png)

## Measurements

| Active bedroom frames | Frames | Solver mean, ms | Writes mean, ms | Normals mean, ms | Whole cover mean, ms | Whole cover p95, ms |
| --------------------- | -----: | --------------: | --------------: | ---------------: | -------------------: | ------------------: |
| First session         |    980 |           0.366 |           0.047 |            1.070 |                1.550 |                 2.2 |
| Second session        |    894 |           0.412 |           0.051 |            1.096 |                1.634 |                 2.4 |
| Both                  |  1,874 |           0.388 |           0.049 |            1.083 |                1.590 |                 2.3 |

Normals used **68.1% of the cover update time**. Their mean stayed close to 1.1 ms across frame intervals up to 20 ms, 20 to 40 ms and above 40 ms. Solver time rose from 0.222 to 0.445 to 0.731 ms across those intervals. The facade rig averaged 0.063 ms in the bedroom and the privacy shades 0.003 ms.

Every sampled moving bedroom frame updated the cover. The second trip to the study included 281 updates over 304 frames as the next view loaded. Once in the study, the character remained asleep and the cover had zero updates in 609 frames across both visits. Pausing or requesting reduced motion stopped frame submissions through these routines during each subsequent four-second window. The second motion switch captured one cover reset and a single slow facade call. Reset normals are part of the reset cost, outside the active normals timer.

Try recomputing normals only on the faces touched by displaced vertices. Include each affected vertex’s full triangle neighborhood when accumulating normals. First count how much of the fitted surface moves. If almost all of it moves, a contiguous typed-array pass over the full index may be cheaper. Check against the existing lighting in close views at both ends of the breath, on room returns and after a motion reset. Measure total cover time including the work to find affected vertices. These are proposed experiments. Neither has been timed here.

## Method and limits

Two fresh Chromium sessions ran one at a time on Windows with an i7-12700K and RTX 3080 Ti through ANGLE D3D11. Both used a 1440 × 1000 viewport, device scale 1, the embedded scene, October 15 at 05:00 Pacific and the sleeping Lizard. The [browser probe](probe.cjs) pins the arrival character and inserts timers into the compiled modules served by the local preview. It preserves every solver and Three.js call. The module hashes and browser version are in [the results](results.json).

Each session starts with five seconds of warmup. The pooled sample combines three nine-second windows in each session, first at rest in the bedroom with motion on, then after resuming motion, then after a trip to the study. The second session also captures the control changes and 600 ms afterward in separate samples. The probe uses the existing pause and map buttons through DOM clicks, then switches the browser motion preference. Room samples start after the selected room becomes current. Arrival and loading are excluded.

Timers measure elapsed milliseconds around synchronous JavaScript. The cover includes chest lookup, the solver, position writes and normals. The last three have nested timers and must not be added to the cover total. The facade includes the noren. The browser clock advances in roughly 0.1 ms steps. Interpret small means across many frames. A shared desktop, timer overhead, scheduling and garbage collection can affect individual samples. No outliers were discarded. GPU transfers, draw cost and other avatars are outside this measurement. The measured share is of the cover’s time alone.

## Repeat

For this baseline, serve the compiled site at revision `30376baa4` on port 8080 and run the following from the repository root. The probe fails if the compiled call sites have changed. The [follow-up comparison](../2026-12-25-duvet-normals/README.md) runs against the optimized module. Compare the [frame records](frames.csv) and the summaries under `.jekyll-cache/visual-qa/duvet/`. Frame intervals use the controller’s time delta. The [summary script](summarize.cjs) groups them at 20 and 40 ms and reports nearest-rank percentiles.

```powershell
$job = "artwork/concepts/coastal-home/2026-12-25-duvet-profile"
node "$job/probe.cjs"
node "$job/probe.cjs" --transitions
node "$job/summarize.cjs"
```
