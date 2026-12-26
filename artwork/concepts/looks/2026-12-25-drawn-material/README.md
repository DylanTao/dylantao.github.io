# A dive in Field notes

On December 25 Sirui asked to take fewer shortcuts when drawing the different styles. Could a visitor see the reef through the same ink and opaque colour as the house?

## What a swimmer saw

The two frames below show the same view from one metre below the wave. The camera, clock, weather and scene stay fixed as the lab switches between the old Field notes shader and the new one.

![Field notes previously left the submerged view on blank paper](shallow-before.webp)
![The new drawing follows individual kelp fronds, their shadows and the caustics on the sand](shallow-after.webp)

![The darker water at eight metres, with the small fish at the edge of the kelp](deep-after.webp)
![Ink and two bands of shallow water wind around the beach and the seals](shore-after.webp)

## What changed

The previous drawing relied on solid surfaces in the structure pass. Reef life and light on the sand live in the lit frame. A diver looking at those objects could see only paper. The drawing now samples the lit reef at the centre and four neighbours. Ochre, olive and jade washes take their cues from local light. The difference between each sample and the surrounding colour controls the weight of the ink. In my first study, the outlines broke into pairs of pixels. The four neighbours keep those lines continuous along the kelp.

The camera tells the drawing when it crosses the displaced surface, including at the crest of a wave. During a dive Field notes skips the extra scene draw for structure and keeps the targets ready for surfacing. Over water it places two contours at 12 and 37 cm of modelled depth, blends the shelf into the colour of the lit ocean and lifts the ends of the short strokes. Pausing motion holds the ink still. The drawing still uses mean sea level for the wash from shore. This study does not trace a new optical interface at the waterline.

## What the browser showed

The range below is the 95th percentile minus the 5th percentile of display luma in the central 70% of each axis. It checks whether a view is blank. It says nothing about frame rate. The last column tracks the cumulative structure draws from the end of the old frame to the end of the new frame. All four dives held the counter steady. The new shader uses five texture samples per pixel under water and up to seven on land.

| View                        | Previous range | New range | Structure draws |
| --------------------------- | -------------: | --------: | --------------- |
| Outside the house           |             85 |        85 | 18 to 19        |
| Seals on the beach          |             72 |        72 | 21 to 22        |
| Looking across the shelf    |              4 |        23 | 24 to 25        |
| One metre                   |              4 |        45 | 28 to 28        |
| Three metres                |              4 |        21 | 30 to 30        |
| Eight metres                |              4 |        21 | 32 to 32        |
| Looking up through the kelp |              4 |        64 | 34 to 34        |

At one metre the three quality settings gave ranges of 51, 45 and 45 from low to high. The shore PNG matched byte for byte on return. At a 1440 × 1000 viewport dragging changed 57.7% of the study pixels and zooming changed 42.5% using the [gate check](../../coastal-home/2026-12-25-gate/screens.cjs). At 1440, 1280, 768 and 390 CSS pixels wide the canvas was nonblank and the document had no horizontal overflow. Chromium reported no console or page errors. These are desktop browser captures. A physical phone and continuous underwater frame timing are still open.

## Repeat the study

Run `node artwork/concepts/looks/2026-12-25-drawn-material/study.cjs final --screens` from the repository root against the Docker preview. The harness reuses the October clock and diver positions from [the crossing study](../../coastal-home/2026-12-24-dive/README.md), verifies that the swimmer is actually submerged and compares the fragment shader in `70b197adc` with this branch. The old shader gets its original structure pass. The clock is held at 13:00 Pacific and reduced motion is on.

Branch `work/drawn-1225`. Full-size renders, exploratory images and logs are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-25-drawn-material/`.
