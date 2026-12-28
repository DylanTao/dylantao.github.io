# All years in landscape

December 28, 2026 · Build rhythm

I turned the phone sideways and tried to reach the last button in the [year picker](../2026-12-28-year-picker/README.md). At 844 × 390 the grid ended 132 pixels below the screen. Pressing End and Enter brought up the chart, but I had to scroll back to find the number I had asked for. The top of the focused button was 20 pixels above the screen.

![In the light theme the current count, chart controls and all ten years fit in the same short window.](years.png)

The [grid](../../../../_sass/_github-activity.scss) now uses four columns in this view. At 568 × 320 it uses six. Each button still has at least 44 pixels of height. The back-to-top arrow steps aside while the choices are open on smaller screens. The short view also gives the navigation bar a solid background, since I could read the title through it in WebKit.

![In the dark theme the total for all years appears above the cumulative chart. Focus has returned to the year button.](total.png)

The [picker](../../../../assets/js/build-rhythm-overview.mjs) brings the card below the header if the choices would run off the screen. On the same 844 × 390 visit in Chromium, the button stayed 116 pixels from the top through opening, choosing and reopening. At 390 × 844 the page stayed at the top throughout.

The [browser test](../../../../test/visual/build-rhythm-story.spec.js) checks the grid, total and focus after selection and Escape. I also tapped All years and returned to 2026 in WebKit at 844 × 390, 667 × 375, 568 × 320, 390 × 844 and 320 × 520. These were emulated screens. The local `2026-12-28-year-landscape` archive keeps both visits, including the clipped view and the attempt that left the title visible through the header.
