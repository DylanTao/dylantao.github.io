# More room for the year

December 28, 2026 · Build rhythm

The closed year control matched the page, but opening it produced a tall system list with a bright blue selection. The number, label and picker also competed for one baseline. The total now has its own line, with a quiet label and a separate year button. The chart still uses the GitHub calendar.

![All years in the evening theme. The selected period is highlighted, with the end of the line visible beside it.](all.webp)

The year grid has three columns, newest first. The selected option takes focus. Arrows move through the grid, Home and End jump to its ends, Enter chooses, and Escape returns without changing the period. A tap outside dismisses it. At phone widths the panel uses the full inner width and the chart controls move below the count.

![A phone with the year choices open](phone.webp)

The three-column grid becomes four columns between 481 and 740 px. Up from 2024 in the three-column view used to land on 2026. Now the top and bottom rows stop vertical travel. Where All years fills two cells, moving down to it and back up returns to the same year. This leaves the selected total unchanged until Enter or Space.

The daily calendar retains square cells and its fixed plotting area across the three annual views. The all-years line gets a taller plot on wide displays. The extra resize notification used to end the year transition after one frame. The chart now recognizes a size it has already drawn and carries on from the visible line.

![The annual calendar in daylight](calendar.webp)

[Calendar and picker checks](../../../../test/visual/build-rhythm-story.spec.js) cover every annual total, returning to a date from the long view, interrupted transitions, keyboard travel and dismissal. [Interaction checks](../../../../test/visual/interactions.spec.js) exercise Chromium desktop and an iPhone-sized WebKit browser. The local `2026-12-28-year-picker` folder keeps the layout comparisons, scripts and logs.
