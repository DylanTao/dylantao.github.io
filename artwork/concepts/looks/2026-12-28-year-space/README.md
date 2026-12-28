# Three switches in sight

December 28, 2026 · Build rhythm

At 540 pixels the year menu covered Weekly and Cumulative. I had given the chart controls a second row at 740 pixels but only moved the menu out of their way at 480.

![The 540 pixel view before and after. At left the year choices cover two controls. At right the choices sit in a row of their own above Daily, Weekly and Cumulative.](rows.webp)

[The width comparison](widths.csv) follows the open menu across nine widths. The five middle sizes each lost 13,600 square pixels of the controls. All nine now have zero overlap. The year grid fits four columns from 481 to 740 pixels. This brings the chart 48 pixels higher than the three-column trial. A narrow phone keeps the three-column grid. The desktop menu still opens beside the latest weeks.

The [keyboard check](../../../../test/visual/build-rhythm-story.spec.js) moves down a row and back up at both ends of each layout. The grid supplies the column count. The remaining space in the last row belongs to All years, even when a new year arrives. The wider and narrower trials, measurements and logs stay in the local `2026-12-28-year-space` folder.
