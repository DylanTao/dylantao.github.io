# Under the glass

December 27, 2026 · The last three comparisons in [Hands on the keys](../2026-12-27-sightlines/README.md)

## From the gate

At 8:55 pm I could see the lamp below the stairs. It took me longer to find the end of the handrail, right in front of me.

![The same entrance before and after. A short warm line follows the slanted rim. The post and the beginning of the handrail stand out against the blue wall.](gate.webp)

The old light sat under an oak beam. I followed a ray straight up from it in the delivered house and hit glass. The beam had gone. The new light follows the middle 29 cm of the outer bronze rim. The [test on the delivered canopy](../../../../test/coastal-entrance-light.test.mjs) checks the mounting at 27 points. The diffuser stays out of sight until the canopy appears.

![On a narrow screen, the dark landing, the lit handrail and the view down to the lower lamp.](walk.webp)

I started by letting the same light reach beyond the little rectangle of paving. The oak came back, but from the top of the steps the rail was hard to follow. Moving the light out to the rim, shortening the source and turning it up brought out the rail and both posts. In the first attempt the light stopped in a straight line in the dirt.

![The light cuts across the ground below the left post on the left. On the right it falls away before the edge.](cut.webp)

I let it fade over the last 56 cm. The [light calculation](../../../../assets/js/home-scene/light-installations.mjs) uses the same distance in the shader and the CPU reference. The dimmer still runs on the steps' clock and reaches 45% after dark.

| Small patches in the gate picture | Before | After |
| --------------------------------- | -----: | ----: |
| Left oak post                     |      7 |    37 |
| Right post                        |     18 |    36 |
| Handrail                          |     13 |    22 |
| Paving                            |     49 |    73 |
| Lower stair                       |     51 |    51 |
| Sky                               |     32 |    32 |

These are median brightness values in matching rectangles of two 1440 × 900 screenshots. I used 0.2126 R + 0.7152 G + 0.0722 B on the saved colour values from 0 to 255. They describe the pictures. The test of the fixture itself uses scene coordinates.

## Beside the paving

![Above, the old soil, a streaky trial and a trial with fine grain. Below, the same patch by the flags before and after at sunset.](soil.webp)

Long strands made the ground look as if the camera had moved during the exposure. I kept the broad patches from the [clifftop study](../2026-12-12-clifftop/README.md) and used finer grain on the soil between them. Its colour and relief fade as a pixel comes to cover a centimetre of ground. The paving keeps its own pores.

I moved the camera 12 mm at a time at 5:46 pm. Across seven frames, following 558 points on the ground, the mean absolute brightness change rose from 0.44 to 2.65 out of 255. In the new view the same reading at fixed pixels was 5.06. The extra detail moves with the ground, with some variation as the view changes. This leaves room to improve the filtering at an angle.

I also tried following the projected width of each exposed bed. The beach views hardly changed, so I kept the [existing bedding filter](../../../../assets/js/home-scene/realism.mjs). Neither test adds triangles to the landscape.

## Behind the stair walls

![Four views from the walk. The gate frames the sea, the upper stair leads to the lower doorway, a side view passes the rail, and the view back faces the garden.](steps.webp)

The exported shrubs already share meshes by material. There was more to save behind the walls. The [first test](../2026-12-25-gate-cost/README.md) treated each triangle of stone separately. An object directly behind the diagonal between the two halves of a wall could still get drawn.

I kept the 8 cm margin and paired triangles only along matching edges. For each [panel](../../../../assets/js/home-scene/entrance-cull.mjs) the whole object has to sit behind both faces and inside all four outside edges. The [tests](../../../../test/coastal-entrance-cull.test.mjs) include a 1 mm gap, a fold, a concave pair and a reversed triangle. Shadows, reflections and picking keep the full scene.

| Walk position | Median draws before → after | Median frame, ms | 95th percentile, ms |
| ------------- | --------------------------: | ---------------: | ------------------: |
| Gate          |               2,595 → 2,515 |        63.5 → 63 |             73 → 65 |
| Garden        |               2,399 → 2,327 |        63 → 63.5 |             66 → 80 |
| Steps         |               3,200 → 3,098 |        63 → 63.5 |             66 → 66 |
| Looking back  |                   220 → 220 |          16 → 16 |             18 → 18 |

Chromium on the PC, RTX 3080 Ti, Standard, fixed lens and resolution within each view. At 1 pm I switched between the previous code and the revised code in the same browser. The table keeps the last 18 frames of each 20-frame sample for four samples per version per position. All sixteen checks of the shadow map agreed. The gate saved two milliseconds of median submission time. The upper approach still runs around 16 frames per second on this machine. The slower tail in the garden deserves another look.

In the desktop check of eight still views the biggest difference was one colour level in seven pixels. The trial at 390 × 1000 matched exactly in all eight. The narrow lighting views use 390 × 844. Both sizes emulate a phone on the PC.

The original frames, sampler, trial patches, comparison scripts and logs are under `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-threshold/` on the PC.
