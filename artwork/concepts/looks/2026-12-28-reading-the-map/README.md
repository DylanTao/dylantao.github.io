# Reading the map · December 28, 2026

## The question

Sirui said the type “feels a bit squished” and asked why a hover stopped working after a click. On the same page the last paper ran into the Wall of Rejection. In two project stories, the fourth card sat alone under three very narrow ones.

## What I saw

[Compare two papers](compare.webp). I selected DesignWeaver and hovered over Physion. The notes at right stayed put while the map showed Physion’s share of citations. At the time of the check Physion had 319 of 407, or 78.4%. Leaving the dot returned the preview to DesignWeaver, with 62 of 407. [Select the workshop](workshop.webp) to see the four published connections and two drafts. The diamond sits between the design and evaluation threads.

[Four steps](four-steps.webp). At 1280 pixels wide the cards grew from 221 to 338 pixels. The Wall of Rejection story shortened from 671 to 462 pixels, and Dogtor Portal from 690 to 511. Both still use one column at 390.

## What changed

The first pass pulled the paths sideways to get around titles. Four connections folded too far, and a normalized dash broke up the solid Physion line. The control points of each curve now mirror each other across its midpoint. Labels sit above the paths with a narrow outline around each letter. At six widths from 821 to 1440 pixels the geometry check sampled 241 points per path. It checked for reversals, asymmetric midpoints, crossings outside the nodes and crowded labels.

The same SVG transform used to stretch lines and letters. Now only the lines stretch. Years align with the paper coordinates, and a larger ring leaves extra space for the title. A click keeps the notes open while hover and keyboard focus preview another paper. A title opens the paper’s HTML page. A link labeled PDF opens the document. The thumbnail still enlarges in place.

The year chart has its own snapshot. The percentage uses the lifetime total for the filtered papers. A paper awaiting indexing has no measured share. The catalog describes four public connections, distinguishing a shared question from a benchmark extension.

## How to check

Use the [map](https://dylantao.github.io/publications/#paper-constellation) from a local build of `04f40daaf`. Compare the [desktop](../../../../assets/img/project_pics/paper-constellation/paper-constellation-desktop-1440-light-2026-12-28.png) and [phone](../../../../assets/img/project_pics/paper-constellation/paper-constellation-mobile-trail-390-light-2026-12-28.png) captures. Both came from light Chromium at pixel ratio 1, with Duh hidden for the project illustration. The prior three images are preserved in the excluded design archive. The interaction tests cover keyboard focus, dismissal, filters, motion preferences, two hundred percent text and a working bibliography without JavaScript.
