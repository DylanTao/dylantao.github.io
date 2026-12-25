# What still moves when the doors close?

December 24, 2026 · Y17 · `work/lamp-1224`, live scene from `767466d86`

**Keep the live curtains and noren.** When the doors were shut, the visible panels and the split entry cloth went to sleep. There was no changing geometry for a loop to replace. When the doors opened the cloth responded to the indoor wind. A fixed loop would give up that response.

**The occupied duvet is worth profiling in a browser.** For the sleeping Lizard, locating the chest, advancing the cover, writing positions and recomputing normals took 1.066 ms per 60 Hz frame and 1.295 ms per 30 Hz frame. The dynamic cover changed on every frame. Check the cost of updating normals separately before budgeting a loop for every fitted avatar. Any replay would need to preserve breathing phase and contact through changes of occupant and motion settings. This study timed the live path only. It gives no measured replay saving.

## Time in milliseconds per frame

Each column takes the middle of three run statistics. The means include the frames between 30 Hz ticks. Averages of solver ticks alone would overstate the cost at 60 Hz. The table includes the facade rig, which also dispatches the noren, the bedroom shade check and the occupied cover where applicable.

| View                         | 60 Hz mean | 60 Hz p95 | 30 Hz mean | 30 Hz p95 | What changed in eight seconds                            |
| ---------------------------- | ---------: | --------: | ---------: | --------: | -------------------------------------------------------- |
| Kitchen                      |      0.040 |     0.076 |      0.061 |     0.087 | One visible panel asleep                                 |
| Kitchen door open            |      0.342 |     0.879 |      0.693 |     0.984 | 240 facade revisions                                     |
| Lounge                       |      0.065 |     0.127 |      0.094 |     0.140 | Two visible panels asleep                                |
| Lounge door open             |      0.370 |     0.964 |      0.764 |     1.084 | 240 facade revisions                                     |
| Onsen                        |      0.018 |     0.025 |      0.018 |     0.021 | Entry cloth outside its update range                     |
| Noren close                  |      0.041 |     0.077 |      0.058 |     0.077 | 240 ticks, zero geometry changes                         |
| Noren close, both doors open |      0.168 |     0.392 |      0.316 |     0.402 | 240 ticks, 240 changes                                   |
| Sleep                        |      1.117 |     1.598 |      1.344 |     1.881 | 480 or 240 cover writes. Three pleated shades stationary |

## Reproduce

From the repository root run `node artwork/concepts/coastal-home/2026-12-24-cloth-cost/measure.mjs runs.csv > results.json` with the repository's Node dependencies installed. [The script](measure.mjs) uses the native Three.js and Draco test loader for the delivered shell, bedroom, Lizard rig and bedding. [The 48 run records](runs.csv) separate rig, shade and cover means. The full measurements stay in `C:/dev/site-takeover-worktrees/tools/out/20261224-house/cloth-cost/final.json`.

- Node 24.13.0, Windows, Core i7-12700K, shared machine. Wall time around synchronous CPU calls, including ordinary scheduling noise. Four simulated seconds of warmup per condition then eight seconds sampled at fixed deltas. Three passes, middle pass in reverse order. No real-time pacing.
- Manifest room targets and orbit parameters at 960 × 720, with the actual eight-metre facade offset. The additional close view uses the near camera from the noren test and the native rail. Doors are held shut or fully open. October 15 at 16:45 Pacific supplies the light and wind, with 05:00 for the sleeping routine.
- The cover uses the sleeping clip, the controller's three-bone chest construction and the delivered 289-particle solver. The bedroom's privacy shades only redraw when their openness changes. This sample excludes their draw transition.
- Excludes setup, loading and decoding, the global wind update, routine lookup, clip playback, rendering, GPU upload, browser scheduling, collision-adjusted camera motion, other avatars and physical phones. These figures cannot predict whole-frame performance.
