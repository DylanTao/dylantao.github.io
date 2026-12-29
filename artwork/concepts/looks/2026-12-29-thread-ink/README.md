# The line by Physion++

## How sure is an outline?

“A very faint outline.” Sirui, December 29, 2026. The groups show how he reads the connections between projects. In the morning, moving a pointer across the open space around DesignWeaver drew a black border through the title of another paper.

![Before, the border of the left group crosses What Happened and Why? White patches interrupt the lines near the labels.](morning-before.webp)

![With the pointer in the same place, a pale dotted arc runs behind the papers. The line between Physion and Physion++ stays visible.](morning.webp)

## Follow the line

My reading of the two drawings is that the connections need the strongest ink. I gave the two groups a fine dotted edge and kept a solid contour for keyboard focus. The titles pick up the color of the map itself. Only a small patch directly under the letters softens the lines.

![At night the two contours sit behind the papers in the rotated view.](evening.webp)

![In Silkscreen the page corners are square. The circles and rounded squares still tell full and short papers apart.](night-print.webp)

## A walk through the hours

The browser followed La Jolla time through morning, noon, afternoon and evening. I checked the home page, publications, Crafts, blog, a post, two paper pages, CV, news, Build rhythm and the roadmap across seven looks. I checked the map separately in both projections. A contrast calculation flagged possible problems. Screenshots showed which ones were real. The lettering on the DesignWeaver chair, for example, sits on the drawing’s own light ground.

The clearest failure was easy to miss in a single palette. The CV dates and the box beneath them had the same ink in Silkscreen. In the Crafts trail, the label took its color from the page even when it was on a yellow button. The date now prints on the paper, and the trail label follows the button.

## Before choosing a paper

Turning the map with DesignWeaver selected made its connections easy to follow. Opening the same view with no selection gave me a different answer. I could barely follow the line from Physion to Physion++ in afternoon light.

![In afternoon light the diagonal between the two Physion papers stays visible with the whole map at rest.](afternoon.png)

The daylight opacity now follows the paper. Pencil needs less ink. Evening keeps the previous values. I compared the weakest link among twenty visible connections in each of seven looks. These ratios describe the stroke color composited on the sheet. A thin line still has softer pixels along its edges.

| Light     | Before | After |
| --------- | -----: | ----: |
| Morning   |   2.13 |  3.55 |
| Noon      |   2.14 |  3.59 |
| Afternoon |   2.06 |  3.37 |
| Evening   |   3.27 |  3.27 |

All seven evening pictures matched byte for byte. The [browser test](../../../../test/visual/paper-constellation.spec.js) also changes the time and look with the 3D view still open. The PC keeps the captures in `.jekyll-cache/visual-qa/space-contrast/`.

## Record

Local `main` on the PC. Original frames, browser scripts and measurements are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-thread-ink/`.
