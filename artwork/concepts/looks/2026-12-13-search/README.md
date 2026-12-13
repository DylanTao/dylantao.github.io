# A search you can leave

December 13, 2026 · [Try it in the portfolio guide](https://dylantao.github.io/blog/2026/build-your-portfolio-website/)

Open Search and type “cliff”. I want to see the house, find out how many other matches there are and still have a way back to the sentence I was reading.

| On the phone before                                                           | Same width now                                                     |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| ![Duh sits over the first row and the footer repeats the prompt.](before.png) | ![The first row is clear and Close sits below the list.](open.png) |

Duh could land over the first result. The search button also opened the palette twice. It took one tap to do both. Putting the palette in a native dialog keeps the rest of the page behind it. The button has one listener, and closing returns focus to the control that opened it.

## A little room for typing

| A short view                                                                                     | A narrow view                                                                          |
| ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| ![The House in the Cliff comes first among seven matches, with Close below the list.](short.png) | ![The student research guide wraps to show the whole title at 320 pixels.](narrow.png) |

The short view is a 390 × 377 browser viewport. It checks the space left for results when typing takes up much of a phone screen. A real phone keyboard can also pan the viewport. The palette follows its height and offset while open. The browser trials used Chromium and WebKit on Windows.

## Back to the sentence

![The keyboard focus ring surrounds Close, separate from the highlighted result.](close.png)

The first Tab used to pick the next search result. After freeing Tab, Chromium gave it to the scrolling region. The search field already moves through that list with the arrow keys, so Tab can go straight to Close. Enter there leaves the page in place.
