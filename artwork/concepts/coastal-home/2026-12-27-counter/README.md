# By the handle

December 27, 2026 · 3D-A and 3D-F

![On the left the forearm goes through the coffee. On the right the fingers reach around the handle and the rim is level.](grip.webp)

I wanted to see the hand at the grinder. Moving closer brought a different problem into view. On the walk back to the table, the cup was a cuff around the wrist.

The [breakfast sequence](../../../../assets/js/home-scene/activities.mjs) now leaves room between the body and the espresso machine. The cup slides out from under the portafilter before it rises. At the counter and on both walks, the [dining rig](../../../../assets/js/home-scene/dining.mjs) uses the same handle and palm measurements as the seated sip. The thumb stays up and the cup follows the hand through the turn. The handoff to the seated animation is still a change of pose.

![Grinding, reaching under the portafilter and drawing the cup out. Below, carrying it past the counter and the seat, then drinking.](route.webp)

The [grip test](../../../../test/dining.test.mjs) steps through both trips at 24 samples per second for each of the five figures. It checks the grip in hand space against the cup’s handle, the vertical axis, the return to the tray and the clearance beneath the portafilter. This tests joint positions and a bound on the rim. It cannot tell whether every finger touches the ceramic.

## The view from a phone

![Old and new views at the grinder, then old and new views at the table. In the first seated view the figure is at the far right edge.](sightline.webp)

The [portrait orbit](../../../../assets/js/home-scene/hour-shots.mjs) follows the feet along the step and the worktop, then retraces the same path. At the grinder the horizontal distance between the projected head and working wrist grew from 6 to 40 pixels. At the table the head moved from x = 337 to 176 in a 390 pixel frame.

One trial passed the still checks and brushed an obstruction between them. In a sweep at 20 samples per second there were 40 affected samples across the two trips. Moving the worktop end of the path 20 cm forward cleared them. In a fresh public replay all 131 samples from the chair to the first drink were clear. Turning the screen restored the wide kitchen. After a drag and zoom, the visitor’s angle and distance survived two rotations. Rooms then took the visitor to the study. The page card keeps its original view.

## Cost of the closer view

Two passes in opposite order, 2.5 seconds per sample, Standard quality in Chromium at 390 × 844. I fixed the time in La Jolla to October 23 at 11:57 am and held the same figure and action for each camera pair. [Measurements and positions](frames.json) include the two slower samples.

| Position               |  Draw calls | Median interval | 95th percentile |
| ---------------------- | ----------: | --------------: | --------------: |
| Grinder, original room |       1,028 |        17–18 ms |        29–30 ms |
| Grinder, following     |         673 |        16–18 ms |        23–31 ms |
| Seat, original room    | 1,032–1,034 |        18–29 ms |        30–38 ms |
| Seat, following        |     725–726 |        16–18 ms |        28–32 ms |

Both positions submit fewer draws and triangles. The timings overlap. These are desktop measurements at phone dimensions. A physical phone remains a separate check.

The [camera regression](../../../../test/coastal-hour-shots.test.mjs) covers both trips at 390 × 1000. The raw captures, sweep, timing scripts and continuous replay are kept at `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-counter/`.
