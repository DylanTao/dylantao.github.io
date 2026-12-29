# Keep the landmarks

## What should a click change?

“We don’t need to, like, just hide everything.” Sirui, December 29. Zooming every time I clicked made it hard to compare two branches. The new view keeps the same camera and all 19 marks. The branch I choose stays bright. I can still reach the others.

## A false junction

From DesignWeaver, two long connections ran through the marks for the two drafts. My first reading was that the lines stopped at those drafts.

![With straight links the two long paths run through the drafts.](straight1440-yaw0.webp)

![Two arcs separate the workshop on the left and the open question on the right.](paired1440-yaw0.webp)

![Both links are still visible after a turn in a narrow window.](paired850-yaw30.webp)

## How I judged it

I pinned DesignWeaver in Chromium at 1440 and 850 pixels. At four tilts (−18°, 17°, 37° and 72°) I stepped through a full turn in 10° increments. At each stop I sampled 51 positions on each of the five connections. A link passing within 14 pixels of another mark counts once for that pair. Text and line crossings are outside this count. [Measurements by tilt](passes.csv).

| Trial                                                 | Close passes | At the home angle across both widths |
| ----------------------------------------------------- | -----------: | -----------------------------------: |
| Straight                                              |          632 |                                   10 |
| Shortest clear arc                                    |           16 |                                    0 |
| Also avoid neighbouring departures                    |           23 |                                    0 |
| Prefer opposite bends for workshop and research links |           17 |                                    0 |

I chose the last version. One more close pass in the sweep was worth separating the two long paths in the first view. All five connections remained present. No pair of button boxes overlapped by more than a pixel on both axes at the sampled stops. This check covers one paper and a set of settled cameras. The [browser tests](../../../../test/visual/paper-constellation.spec.js) also turn the map in one-degree steps and check both outlines.

## A shorter card

The short question already on each paper page fits beside the map. Moving the long explanation to the closer view makes room for the original figure. A 3-pixel inset keeps the image corners clear of the frame. The lens is 8 pixels away, even on the widest figure.

![DesignWeaver shows the figure and one question in the side rail.](final1440-railtao2024designweaver.webp)

![The HotSpot figure keeps its aspect ratio with the zoom button clear of its corner.](fitted850wang2025hotspot.webp)

The estimates at the three corners are a reading of each project. The rings use the same citation bands as the timeline. The percentages have no role in sizing them.

I also tried choosing Physion with the last row near the bottom of a 1280 × 800 window. The card used to start 368 pixels above the viewport. Now the card starts 80 pixels below the top in both views. The page makes room for it below the map if needed. Scholar keeps the filters and the chart while the card is open. Clearing the card brings the overall counts back. The browser anchors to the map so a question mark stays under the pointer through zoom and Escape.

## Record

December 29, 2026 · `main`. Full captures, the straight and curved trials and `sweep.cjs` are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-constellation-return/`. The sweep runs from the working copy in `.jekyll-cache/visual-qa/return-1229/` with the site served on port 8080.
