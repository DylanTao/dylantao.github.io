# The last year on the chart

On a 1280 × 800 laptop, scroll down 15 pixels on Publications. In both themes, the Back to top button covered a 20 × 35 pixel slice of the final bar. Clicking the year took you to the top of the page.

| Before                                                                    | After                                                                               |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| ![The arrow obscures the year at the right end of the chart](dark-15.png) | ![The arrow sits outside the Scholar panel and 2026 is legible](served-dark-15.png) |

The year moved 53 pixels to the left. The card now stops 8 pixels before the button. The space comes from the existing page margin first. A wide screen with room for the arrow keeps its full column width. A hidden arrow also lets clicks through, wherever it sits.

## Repeat the check

Serve the site at `http://127.0.0.1:8080`. In a scratch directory, set `SITE_ROOT` to the absolute path of the checkout and run `node` with the full path to [verified.cjs](verified.cjs). For the earlier layout, use a preview of `396e00c81a` with the same script.

[The 44 observations](served-results.json) cover nine browser widths from 992 to 1600 pixels, two themes and several scroll positions. The script uses Chromium with reduced motion and WebGL disabled to isolate the layout. Each row records the button, year and card bounds in CSS pixels, the overlap along each axis and three hit tests. The second hit is at the year label. A zero on either axis means the boxes do not intersect. At 1280 pixels and a scroll of 15 pixels the second hit changed from `back-to-top` to `2026`.

The browser test in `test/visual/paper-constellation.spec.js` also checks the side column on the map down to 821 pixels, the hidden state and the keyboard trip back to the top.
