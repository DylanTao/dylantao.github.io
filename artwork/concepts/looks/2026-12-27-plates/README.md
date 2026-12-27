# Where the inks part

December 27, 2026 · Cosmic cel, the sea mirror and the comparison tool · baseline `133e7fc70`

## The window

![Whole home in the afternoon. On the right, two thin traces of colour show on opposite sides of the window mullions.](window.webp)

Look at the dark upright just below the blue fireplace. From across the house a little magenta spills past one side and cyan past the other. Zoom in at the desk and the marks on the screens stay where they were. The two crops cover the same 600 by 378 area of each frame.

The fill already samples twelve places around a point. Each nearer object in that ring can leave a little ink on the surface behind it. I used the direction of those samples to separate the inks. The offset grows from four to fourteen metres. It leaves the black line, lights, faces and sea alone. At night the inks shift to violet and mint.

The visual reviewer picked out a stray streak below the terrace in an early sunset picture. A fold in a cliff can put two points at different depths without a second object coming between them. The last pass requires a change of object as well.

![Five points in a sunset pan. Original at the top, revised in the middle and darker pixels where the colour changed below.](pan.webp)

I took pairs at 17 angles with the sun just above the horizon, moving 0.003 radians per step. The seam under the terrace stays a single line. At the desk all 665,600 pixels matched the original. In the wider study the largest difference in any colour channel was 3 out of 255. Those comparisons use the original PNGs.

## Following the visitor

![The 320 px browser view of Cave study with the Rooms control and both screens visible.](narrow.webp)

The visitor reviewer asked what kept focus on the way back. In the 390 px touch check, Whole home → Cave study → Living floor → Whole home returned focus to the canvas after each selection. At 320 px the 280 × 352 card used a 560 × 704 buffer. The room name and controls stayed clear. On the keyboard, Tab and Shift+Tab moved between rooms. Enter selected one and left the map open. Escape returned to the Rooms button. Look around and Back inside worked by pointer.

The rendering reviewer asked for the same trip without screenshots. With motion on at 390 px, both versions used a 350 × 352 buffer. The 95th percentile frame gaps in order were 105, 49, 36 and 40 ms before, then 101, 47, 33 and 44 ms. The first two selections still had isolated pauses over half a second. One trip per build on a desktop emulating a phone cannot settle the cause. Both logged the same existing terrain and sky shader warnings.

## Cost of the printed view

Two shaders took turns over the same scene and uniforms in desktop Chromium on the RTX 3080 Ti. The table shows GPU milliseconds for the print pass alone at 1024 × 650. Each column has 100 readings per view after eight warmup frames. The stop condition was 0.15 ms of extra median time or a loss of detail at the desk.

| View        | Median before | Median after | 95th before | 95th after |
| ----------- | ------------: | -----------: | ----------: | ---------: |
| Whole home  |         1.520 |        1.560 |       1.905 |      2.035 |
| Cave study  |         1.871 |        1.932 |       2.439 |      2.420 |
| At the desk |         1.606 |        1.599 |       2.382 |      2.233 |

## The reflected coast

![The Realistic view looking into the cove with the afternoon light on the cliff.](mirror.webp)

A scan decides which glass to leave out of the small sea mirror. With 1,609 meshes it used to wrap every material in an array and flatten it. A mesh with a single material now gets one direct check. A mesh with several keeps the rule that any transmitting part excludes the whole. A failed draw still restores visibility.

A single scan was shorter than the browser clock could reliably resolve. Thirty alternating batches of 32 scans on each version put the median at 0.250 ms before and 0.125 ms after, per scan. The 17 exclusions matched. All 1,327,104 half-float values in the two colour attachments matched in the 1280 × 800 check. This only saves work on a refresh. The number of draws is unchanged.

## Thirty pairs of pictures

I built the site twice with the same manifest and static light field. In Chromium on the RTX 3080 Ti, all ten looks reached all three cameras at 2560 by 1440. The comparison checked the eye, heading, pitch, radius, projection, lens, minute and theme on each of the 60 stills. In Cosmic cel the coloured edges are easiest to see against the bright rock at noon. Inside the lounge at night the chairs and wall panels read much as before. Water, fire and other moving parts can differ between visits.

In the separate Realistic timing runs, median GPU time per frame off the coast went from 47.09 to 46.32 ms. The 95th percentile frame gap was 66.8 and 66.7 ms. In the lounge the two medians were both 33.37 ms and the 95th percentile gaps both 50 ms. One run on each build leaves the speed question open. Both restored the light field and reported no browser errors.

## What we would lose in the water

At 2560 by 1440 the mirror covers 853 by 480 texels. I tried skipping small objects in that pass, using the projected radius of each mesh's bounding sphere. Skinned and instanced objects, meshes with children and morph targets stayed. A radius of two texels saved 158 to 210 draws in the first three views. All the RGB values matched. Five of sixteen more angles lost colour.

The water also uses depth to place each reflection on a wave. In a second sweep I read back RGB and the depth samples for three fixed cameras and 28 more viewpoints. A two-texel limit changed 12 views. Even one texel changed both colour and depth at angle 9, by one sample. Restoring the objects recovered every sample in all 31 views. Hiding all eligible meshes changed both readings every time. These are differences in the mirror, before the wave samples it.

For the one-texel limit I timed 64 mirror draws per version per view after warmup, in groups of four with the starting version reversed each group. The extra work of selecting meshes is included in the CPU submission. Repeating four captures together can stall the GPU queue. These timings cover just that experiment.

| Camera   | Draws saved | Median CPU ms before / after | Median GPU ms before / after | GPU 95th ms before / after |
| -------- | ----------: | ---------------------------: | ---------------------------: | -------------------------: |
| Offshore |         106 |                      14 / 13 |                13.52 / 13.39 |              22.39 / 27.53 |
| Cove     |          77 |                      12 / 12 |                12.45 / 11.82 |              28.10 / 25.24 |
| Shore    |          76 |                      12 / 12 |                11.80 / 11.53 |              28.20 / 26.79 |

I left size culling out. The offshore median improvement was small and the slow end of that run got worse. A future test could use solid cliff faces to prove which objects are hidden from the reflected eye.

## Looking through glass

Three draws the background again for glass and water. I timed that pass in Realistic from the switch to its 2560 by 1440, four-sample mipmapped half-float target until the switch back. The disjoint timer check passed. The capture used 76 GPU readings per view after eight warmups, with no screenshots while timing. Two visits to the same offshore eye at noon took 19.48 and 19.07 ms at the median, 22.24 and 20.81 ms at the 95th percentile. Each drew 1,357 calls. The cove took 15.55 and 17.14 ms respectively with 1,375 calls. These are durations within a frame. Removing the pass would change the pool and other glass. The next check is which surfaces reach a visitor walking toward them.

The Windows evidence folder is `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-plates`. It holds the rejected colours, slow pan, scripts, raw frames, camera records and timings.
