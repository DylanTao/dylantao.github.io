# Which questions meet?

December 29, 2026 · [Paper Constellation](../../../../_projects/paper-constellation.md) · `60036789b`

The [previous desktop map](previous/paper-constellation-desktop-1440-light-2026-12-28.png) and [phone crop](previous/paper-constellation-mobile-trail-390-light-2026-12-28.png) showed separate endpoints. They left out the moment when several questions become one line of work. Follow the two drafts from DesignWeaver. One branch splits, and four paths enter the group at the top right. Two of its four questions are already under way.

The timeline keeps the tangents at either end of a path in balance. A label masks the line underneath. The workshop adds six paths on demand. Those paths use the measured markers as obstacles, so a long title can no longer push a curve across a paper.

![DesignWeaver selected in the rotating map, with its original figure and separate page and PDF links.](space.webp)

In the optional view, height carries time and each corner stands for a question. The weights are editorial. Drag or use the rotation slider. Selecting a point brings the immediate connections into view. The card keeps the destination explicit. There is no idle animation or second set of edges.

## Checks

The [desktop and phone tests](../../../../test/visual/paper-constellation.spec.js) checked 18 timeline paths across six widths. The workshop check sampled each extra path at 481 points. At a quarter turn the projected labels used to run into each other. A final placement pass looks for the nearest clear edge when a collision remains. At 821, 850, 1024, 1280 and 1440 pixels, the overview buttons stayed apart at five-degree intervals through a full turn. These are Chromium results.

The first two light captures use a 1440 × 1000 and a 390 × 1000 viewport. The mobile crop starts 75 pixels below the trail origin so the preceding paragraph stays out of the image.

## Two outlines and a closer look

The [first desktop map](previous/paper-constellation-desktop-1440-light-2026-12-29-first.png) and [phone view](previous/paper-constellation-mobile-trail-390-light-2026-12-29-first.png) left the connection between one 2027 paper and an open question implicit. The later timeline at `4557d3c02` draws that path. The first two points in the group of four now rise slightly from left to right. They overlap in time. Only the last two are plans.

The other outline follows DesignWeaver, two revisions and three questions that came out of them. A click inside either outline traces its paths. The legend gives the three research questions dotted lines and leaves shapes to identify kinds of work.

![A closer view of DesignWeaver brings its original figure into the map.](closer.webp)

The second level of the timeline adds the figure and the reason a neighbor is here. The paper stays selected when you zoom out. The controls work with the wheel, a double click or the keyboard. At 850 pixels wide, the seven previews fit inside their panels and stayed clear of other titles and markers.

![The rotating view uses a single reference plane and three dotted guides.](orbit.webp)

In the earlier rotating view, a rectangle could pick up the wrong papers when the map turned. The two groups now follow their own paths. We removed the extra markers under displaced labels. The overview stayed free of button collisions through a full turn in five-degree steps at five widths. The timeline check now covers 19 paths plus six workshop links. The new mobile crop starts 49 pixels below the trail origin after removing a repeated heading.

## Turning the map, December 29

At the start of this pass a label could travel 309 pixels in a one-degree turn. In the new view the largest step was 10.61 pixels. A full turn brought every label back to its starting place. Drag up or down to tilt the map or use the arrow keys on the rotation control. Where labels compete for space, the small point at the end of a leader shows the projected position. The weights behind that position are my reading of the work.

![An early tilted view used thicker lines to suggest the two groups.](tilt.webp)

Thick lines made it hard to tell the group from the sequence. Each outline now marks a research thread. The edge follows the markers as the map turns and bends away from unrelated papers. The [rotation test](../../../../test/visual/paper-constellation.spec.js) checks the centers of all 19 markers against both outlines every ten degrees.

![The same two outlines follow their projects in the rotating view.](threads.webp)

The timeline has 20 links. Selecting the workshop reveals 12 more. They mark shared questions. One connection represents the four projects at the upper right. Seven ongoing projects and two plans stay anonymous. The link in the workshop card opened the workshop site in both views.

![The workshop selected on the timeline, showing the questions that connect it to other work.](workshop.webp)

The [previous desktop](previous/paper-constellation-desktop-1440-light-2026-12-29-second.png) and [phone](previous/paper-constellation-mobile-trail-390-light-2026-12-29-second.png) captures show the earlier eight questions. The new pair comes from `e2a5fbd0e`. The phone crop starts 52 pixels below the trail origin.

## What grew out of this paper?

A question mark used to end the conversation. Focus the first question in the purple group and follow the line down through two drafts to DesignWeaver. The same five connections appear on the phone. The trace stops when it reaches a published paper, so work that merely shares a topic stays quiet.

![A question above the drafts highlights its three earlier connections and two immediate successors.](lineage.webp)

The first 3D check asked whether every point sat inside the right outline. All 19 points passed, even when the two fills crossed between them.

![The earlier outlines enter each other near the two planned projects.](overlap.webp)

The two outlines now share a grid. Where they compete for the same patch of screen, a narrow strip of background separates them. During a fast turn, the links take over as labels fall behind their points. Both outlines return when the view settles.

![The starting view with a gap between the purple and green research threads.](separated.webp)

In Chromium I sampled a full turn in five-degree steps at four tilts (6°, 17°, 38° and 52°) and two viewport widths (850 and 1440 pixels). I drew both SVG paths into a canvas at 40% scale and counted shared pixels, ignoring the fades. The earlier version overlapped in 332 of 576 views. The revised version overlapped in none of those views. The browser test checks for intersections during a full turn alongside the point and label checks.
