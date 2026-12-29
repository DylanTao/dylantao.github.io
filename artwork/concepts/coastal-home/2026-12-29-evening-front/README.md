# The stone above the glass

## What can I see from the water?

Sirui asked for an independent review of the exterior on December 29. I returned to the [December 7 sea camera](../../../../docs/house/architecture-review-2026-12-07.md). The question for M3 was whether the opening in the upper floor still reads as glass set into stone when the direct sun goes away. The camera alone leaves the roof lifted. The first four pictures show the section. The last comparison includes the same view with the roof closed.

## Four hours on the same day

![At 2 pm the cut above the house interrupts the bands of the rock.](840.webp)

![At 4.43 pm the sky and the face of the cliff have turned pink.](1003.webp)

![Nine minutes later the upper opening still has a dark frame and a lit room behind it.](1012.webp)

![At 9 pm the rooms read through the openings.](1260.webp)

## My reading

I can still see the vertical edges and the warm room behind the glass nine minutes after sunset. The broad face above that room loses nearly all surface relief. I would try carrying a few of the sediment bands across the cut before increasing the room lights.

For a check on that reading, I sampled four fixed rectangles in the original 1600 × 900 captures. At 4.52 pm, the median luma of the upper face was 71.7 and the right cliff was 72.0 on a 0–255 scale. Their middle 80% spans were 3.2 and 30.6. That measures visible variation in these two patches. It cannot distinguish lighting from texture. A gull crosses the left study, so the opening sample sits to its right.

## Three ways to carry the beds across

![At dusk the original and the regular bands are above the two irregular trials. The last two rows compare the original and the chosen cut in daylight and at night.](compare.webp)

The first row shows why I left the regular stripes out. They repeated like siding. The next trial, on the left of the second row, broke up that rhythm, but mottled the right cliff. The version on the right follows the high vertical cut and fades into the returns. The last two rows compare the original on the left with this version on the right at 2 pm and 9 pm.

I traced 209 rays through the upper sample in the running scene. All met the carved mainland at the 16.1 m plane. Changing the liftaway roofs had done nothing from here. The new bands use the height, erosion and grain already in the sandstone shader. They fade with distance and leave the silhouette alone. The sharp outside corner still shows.

At 4.52 pm the [second set of measurements](stone.csv) puts the upper face at 70.6 with a middle span of 7.1. The three control patches retained their medians and spans to one decimal place at that hour, both in the trial and in a fresh run from source. A gull crosses the sill at night in the repeat, so I left that reading in the file and excluded it from the comparison. Those checks concern the visible tone in small areas. They say nothing about the cost per frame.

## What the roof hides

For the bottom picture I selected Outside before placing the camera. The roof lift reads zero at all four hours. The arch, a garden and the palm above the opening come back into view. The flat return on the right belongs to the section. Use [these settings](outside.json) to check the exterior and the original settings to look through the building.

## Record

December 29, 2026 · `main`. Full PNGs, the four [camera settings](sea-front.json), the lab log and measuring script are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-constellation-return/`. The [measurements](luma.csv) use the original pixels. The WebP illustrations above are for visual comparison.

Run `node bin/lab_scene.cjs .jekyll-cache/visual-qa/return-1229/front --base=http://127.0.0.1:8080/ --clock=2026-12-07T14:00:00-08:00 --look=realistic --w=1600 --h=900 --dpr=1 --actions=@artwork/concepts/coastal-home/2026-12-29-evening-front/sea-front.json`. The sun and camera are fixed for each frame. There are small differences in moving birds and water.
