# The sky behind the kelp

Three metres down, the kelp had a second horizon. The same view on the way up had a wall of green above it. Both came from the way Cosmic cel finds the sky. It asks a drawing of the solid parts of the house and coast where those parts end. That drawing can see straight through water.

![The earlier three metre view. A band of daylight sky crosses the kelp.](before.webp)

![The same view. Sunlit blades stand out from the blue and the next row fades into the water.](reef.webp)

## Keep the wave

Start with the light that reaches the swimmer. In the last 25 centimetres before a wave reaches the eye, blend in a second way of printing it. The same dots that carry midtones on the house now follow the colour of the water. Where the light changes sharply across the image, draw an edge. That picks out fins and the sides of the kelp. Distant leaves lose contrast and the ink goes with it.

![Three centimetres below the local wave. The white line separates daylight from kelp.](wave.webp)

The first trial kept the fish but lost the black stems. A blue print kept the stems and lost the gold. In both, adapting to the dark made the evening look brighter than the afternoon. We kept some of the colour of the light in the day print and gave the night print a separate indigo ground. Follow the small school behind the yellow fish to see how the edges change.

![At eight metres in daylight, a gold fish crosses a dark stalk in front of a school.](deep.webp)

![At the same depth in the evening, the nearest fish catches a cyan highlight.](night.webp)

## From the coast and back

The [dive positions](../../coastal-home/2026-12-24-dive/positions.json) set the eye on either side of the local surface and at 1, 3 and 8 metres under it. The 21 views include a look straight up through the wave, which was nearly flat at night in the original. The middle 70% of that picture had a gap of 2 between its 5th and 95th percentiles of display luma on a 0–255 scale. The new gap was 54. The three dry views matched the comparison frames pixel for pixel.

The table uses the central 60% of each 412 × 353 PNG, with sRGB decoded before averaging luminance. The camera also moves farther out as it descends. The rows describe these pictures, not a measurement of water clarity.

| Depth |  1 pm | 7:10 pm |
| ----- | ----: | ------: |
| 1 m   | 0.290 |   0.205 |
| 3 m   | 0.222 |   0.069 |
| 8 m   | 0.123 |   0.027 |

Once the wave fills the view the printer uses one texture reading per pixel and skips the extra draw of solid objects. Its draw counter stayed at 17 through the daylight dive, rose to 18 on return and stayed at 23 through the evening dive. The counts describe work in the print pass. Frame rate still depends on the rest of the scene.

A separate [touch replay](../../coastal-home/2026-12-26-shallows/touch.cjs) in Cosmic cel reached 58.5 cm below the wave, held there, then returned 45.9 cm above it. The 390 × 884 viewport used touch emulation on a desktop RTX 3080 Ti. A physical phone and continuous swimming still need a check.

The reference was local revision `7087e33bd`. The original captures, colour trials, camera scripts and measurements are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-kelp/`. See `variants` for the comparison, `diveA` for the first night palette, `under` for the final camera path and `swim` for the touch replay. The scripts are `dive.cjs`, `touch.cjs` and `water.py`.
