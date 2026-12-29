# From the low seat

Sirui asked on December 29 for a check of the transitions between rooms. From the sunken sofa a visitor looks past three things before seeing the water. There is the paper lamp, the suspended fire and the glass front. I started with the light on the arm of the sofa.

## Light at the seat

![The same seat at noon, the globe at night and the breakfast corner. The original is at left in each pair. The lamp beside the sofa now catches daylight, the wood beside it picks up its light and the olive grows out of a pot.](lanterns.webp)

The paper globe moved when the floor dropped. Its bulb was still 1.51 m away, by the curtain. The bulb now sits within a centimetre of the middle of the paper. The shade transmits a little window light in the day. Looking across the edge of the shade, more of the light falls away. That is a visual approximation using the viewing angle. It adds no light or texture.

In the breakfast corner the olive grew straight through a second lamp. The new spot beside its pot has oak under the center and the entire rim of the brass foot. I tried four levels of light. A quarter of the former nighttime intensity keeps the grain visible. The contact check uses the [installed meshes](../../../../test/coastal-practical-anchor.test.mjs). The cabinet and the plant stayed in place.

## Which opening?

![The current arch, the stratum, the lantern row and the wing. Each row shows the sofa at noon, the sofa at dusk and the way in from the pool.](sofa.webp)

At the seat by the floor lantern, the sunset disappeared behind the pier in the third row. The wing in the last row leaves the horizon open but puts the roof edge low over it. The stratum in the second row keeps most of the horizon and removes the bar across the sky. I would keep its height in the next design. I kept the existing arch in the site.

| Opening      | First obstruction above the horizon | Clear angle out of 60° |
| ------------ | ----------------------------------: | ---------------------: |
| Current arch |                          24.3–24.7° |             53.9–56.2° |
| Stratum      |                               31.4° |             53.6–56.4° |
| Lantern row  |  Two seats blocked, 18.9° elsewhere |             29.5–33.2° |
| Wing         |                               13.4° |             52.9–56.9° |

The [five positions](angles.csv) span the back of the sofa at an eye height of 0.84 m above terrace level. I sampled the central 60° of the horizon in 0.1° steps. Looking straight ahead I also measured the first obstruction above level. The rays test the front of the house and its overhang, from 4.05 m inland to 3.1 m seaward of the terrace origin. The images include the nearer furniture. The horizontal bar in the first view leaves another strip of sky above it, so the first obstruction alone does not measure total daylight.

The [comparison](compare.py) uses the [three earlier designs](../../../../docs/house/sea-front-massing.md) with clear panes instead of glowing panes. The views share the same eye, lens and exposure within each column. These are Blender studies for December 21 at noon and 4:55 pm. The running site has its own lights, curtains and furniture.

## Where the doors go

![The old front at left, the revised front at right. Looking from the pool and the terrace, the lounge panel now rests behind the central pane when open. Both openings still close at night.](tracks.webp)

The original glass doors traveled their full width. The kitchen panel passed into the bedroom wall. The other slid through the stone pier. Both outside handles met the fixed glass. Moving the panels farther into the room would put the top rails inside the curtain brackets.

The [new tracks](../../../../assets/js/home-scene/terrace-tracks.mjs) leave the outer glass in place, narrow its bronze uprights and turn the lounge leaf around. The kitchen slides 1.70 m toward its outer pane. The lounge slides 1.75 m toward the center. The air for the curtains now follows those openings. The [sweep test](../../../../test/terrace-tracks.test.mjs) checks the full travel of the panels and pulls against the triangles of the shell and rooms. Chromium walked through the opening and back at night. The adjustments run once on the delivered model. The underlying Blender doors retain their original travel.

The stratum as drawn has seven continuous bays. Three of its posts would land in today's doorways. Keep the lower openings and the two tracks when studying that roof again.

## Above the doors

![Seven equal upper panes on the left, five following the door posts on the right. The pool, the approach from the side and the sunset from the sofa.](clerestory.webp)

I kept both doors open and tried the taller brow again. At left, three of the verticals end above a doorway. On the right, the upper posts meet the lower ones. The interval widens past the fire and the sun sets in the middle of one piece of glass. I would take the five unequal bays forward. Their widest span is 2.85 m. These are sightline studies. A structural check of the glazing falls outside this comparison.

From the repository root run `node artwork/concepts/coastal-home/2026-12-29-sofa/tracks.mjs <output-folder>` to [extract the bronze](tracks.mjs) with both leaves parked. Run [the comparison](clerestory.py) in Blender against that folder. It keeps the camera and the time of day fixed across each pair.

## Record

On December 29 the PC rendered eighteen views in Blender 4.5.9 without saving the house. The original file retained its SHA-256 digest. Chromium supplied the lamp comparisons at noon, 4:30 pm and 7:50 pm. I also took the paper lantern through all seven looks and back to the first. Frames, scripts and reports are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-sofa/`.
