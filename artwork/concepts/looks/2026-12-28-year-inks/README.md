# Which year is selected?

December 28, 2026 · Build rhythm · L1

The [year grid](../2026-12-28-year-picker/README.md) used the corners of the chosen drawing, but it was hard to tell the active year from its neighbours. In light Graphite it looked like white paper on white paper. And when I moved one year to the right with the keyboard, the focus ring nearly touched the selected year.

![Two comparisons of the period picker. Graphite in daylight above, Silkscreen at night below. The first column is the earlier version. In the second, 2026 stays marked as focus moves to 2025.](choices.webp)

Graphite now puts a short band of hatching under the chosen year and chart view. I tried hatching the sides first. A stroke below leaves the width free for the words. Silkscreen swaps paper and ink. The choices have 8 px gaps in both looks. The regular page keeps its own finishes.

## Keeping the dates

The last two years almost ran together on a 320 px screen. Only the final label had moved to the left. One trial made space by dropping 2023. I kept all four dates by giving every label the same alignment, chosen from the space beside the final January. The line and its date coordinates stay put.

![At 320 pixels, the two labels on the right nearly touched. In the revised charts on the right, 2017, 2020, 2023 and 2026 each have their own space.](axis.webp)

The [browser checks](../../../../test/visual/build-rhythm-story.spec.js) move focus off the selected year and measure the space between the next ring and the selection. They also measure the printed date boxes at seven widths from 320 to 1280 px. The first run measured 1.21 px between 2023 and 2026. The 320 px Graphite daylight capture now has 30.62 px.

## Passing behind the controls

When the page widened from 390 to 540 px, pieces of Duh showed between the year buttons as he moved to his new spot. Protecting the entire chart pushed him off the bottom of the phone. Reserving the toolbar and the open grid keeps the spaces between controls clear and leaves him a seat beside the caption.

The local `2026-12-28-year-inks` archive holds the full Chromium and WebKit captures, scripts, four placement trials and comparison sheets.
