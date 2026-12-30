# When the pointer stops

![The same card in its two held positions and at rest, with the level control next to it](controls.webp)

On the blog, leave the pointer still after moving across a card. The light should stay there until you move again. Writing the same three properties 360 times over the next 120 frames served no purpose. After the change there were zero writes in that interval. The held, moved and released card images each matched the old capture exactly.

The spring resumes from the resting position. Switching on reduced motion, losing the window or hiding the page now clears the light, including a queued frame. The synthetic 60 Hz and 120 Hz tests check ten seconds of stillness, restart and fade. These counts measure the card's work alone.

## The volume slider

A level change used to run the same work as changing records. In a real open panel, 100 changes issued 100 waveform width reads and 200 mutations to the Play control. Both counts fell to zero. All 100 labels and events still arrived. The next keyboard step moved from Off to 5%. Music, record and effects changes keep the full update. Duh listens for track changes and skips the extra timer on a level change.

The counters are calls to the underlying methods. They cannot tell how many layout computations Chromium actually performed.

## Repeat

Run the [card probe](hover.cjs) with the preview URL and an absolute scratch directory. Run the [level probe](volume.cjs) with a different scratch directory against port 8080. Each creates its own output folder. The [summary](measurements.json) keeps both visits. Run `node --test test/glass-idle.test.mjs test/volume.test.mjs` for the portable checks. In Playwright use the desktop and phone tests in `site-sound.spec.js`.
