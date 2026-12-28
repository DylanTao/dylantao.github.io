# Words on moving glass

Sirui wanted the controls to feel like glass as the background changes. A label that read well on the blank part of the page was difficult to see over the portrait. The same thing happened to the music credit as the coast moved under it.

![Cosmic cel at night. On the left the portrait shows through Pause motion. On the right its words remain distinct.](night.webp)

![At noon the roofs move behind the music credit. The second panel keeps the words readable.](day.webp)

## What changed

The button takes pointer input for the portrait, and the coast takes input for its canvas. The browser's list of elements under the pointer missed both pictures. Those two regions now count toward the existing picture and veil settings. This doesn't introduce a new read from the graphics card. A plain page keeps the clearer sheet. The smaller labels in Cosmic cel also pick up more of the main text colour where a picture shows through.

## What I checked

Open the time, style and sound panel over the portrait, then scroll to the end of the homepage. In the [40 paired captures](comparison.csv) at five widths, Cosmic cel and Brushwork each appear at noon and at night, over both backdrops. The lowest small text contrast in 12 of the earlier captures was under 4.5 to 1. All 40 clear that mark now. The lowest result is 4.77 to 1.

At 1024 × 768 in Cosmic cel, Pause motion went from 2.83 to 4.77 and the artist line from 3.14 to 5.62. Each reading compares the text colour with the composited background under its rectangle, with the letters hidden. This check covers the words. It doesn't assign a contrast score to the decorative waveform.

![Short phone view before and after tabbing through the controls. The interaction sounds switch has focus in the second image.](reach.webp)

At 320 × 568 the panel scrolls internally. From the volume control, two presses of Tab bring the final switch and its focus outline into view. Escape returns to the opener. The small screen check uses a browser viewport.

## Repeat

Run the Graphite and Cosmic cel cases in `test/visual/site-sound.spec.js` on `mobile-390` and `laptop-1280`. The repeated scroll from the top to the coast and back used a 1280 × 800 window. The Windows captures, `trials.cjs`, `review.cjs` and the contrast samples against `2a61ec82a` are in `site-takeover-worktrees/tools/out/2026-12-28-glass-review`. Repeat the check whenever the panel, the portrait or either coast view changes.
