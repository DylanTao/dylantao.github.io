# Music after Pause

December 28, 2026 · [H6](../../../../docs/todo.md) · Local Windows comparison

Why did the same recording stop more abruptly when interaction sounds were off? I compared Pause on Build rhythm with the effects switch in both positions.

![Before, turning off interaction sounds made Pause cut the recording in about 3 ms. The two new traces fall together over 230 ms.](pause.svg)

[Samples from all four runs](pause.csv). The graph shows the Photoreal recording's gain before the master volume. When the browser suspended the audio context, playback stopped even though the last gain value was still 0.38. I plotted that silence as zero. These measurements show when the signal stops. The musical balance still needs a listening check.

## The change

With interaction sounds off, Pause used to shut down the entire audio context. In this run it was suspended by the first check, 3 ms after Pause. With interaction sounds on, the context stayed open for gestures and the recording had time to fade.

Now the recording gets the same 230 ms release in either case. With effects off I measured zero gain at 231 ms and a suspended context at 256 ms. With effects on I measured zero at 239 ms and the context stayed awake. A quick Play keeps the new recording running. An active musical reply gets its own, shorter release. Hiding the tab still stops the sound immediately.

## Repeat

The control was `a34f6ade1` and the change was on `codex/local-1228-audio-deep`. Chromium played the site’s Photoreal recording on the local activity page. The PC archive at `C:/dev/site-takeover-worktrees/tools/out/2026-12-28-music-pause` holds `sample.cjs`, the clock readings and the plot script. Run `node --test test/coastal-music.test.mjs test/site-sound-silence.test.mjs` for the audio clock, quick replay and reply checks.
