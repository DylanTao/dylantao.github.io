# Keep the room in sight

December 13, 2026 · Layout trial for F10

The open map used to occupy nearly all the space between the clock and the top of the picture. Tucking it below the picture in a narrow column left only two destinations visible on a laptop.

![The existing map over the study and the end of the introduction](above.png)

Letting the sheet reach across both columns gave all nineteen destinations room. At 1280 × 800 the study kept all 410 pixels of its height. The introduction cleared the sheet by 75 pixels.

![A second layout with the floor map on the left and its controls on the right](below.png)

At 390 × 844 the two-column list shows six destinations with the whole picture still visible. At 320 × 600 only two fit at first and 81 pixels of the picture disappear behind the top of the window.

![The narrowest trial with a small map beside the heading](short.png)

These are captures of a local experiment with the study loaded. It stays out of the live controls until a short phone can use it comfortably. Try a shorter picture while the list is open. Check that choosing a destination brings the new picture back into view, that the keyboard returns to Rooms on Escape and that all nineteen targets still work in full screen.

[Styles](trial.css) and [placement function](placement.js) for the second layout. The function replaces `fitPlaces` inside the controller in a local test. It uses the surrounding controller’s variables.
