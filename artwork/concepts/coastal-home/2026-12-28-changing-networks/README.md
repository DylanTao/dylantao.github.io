# What happens if the library stops downloading?

During an orbit test the network changed while two pieces of the house were arriving. I interrupted just the library on the next visit. The 3D button took me back to the portrait. The scene had already finished downloading the main house.

![At left, one lost model put the desk back in 2D. At right, the study opened after one retry.](recovery.webp)

A broken transfer now gets one more request after a short pause. The early request for a room counts as the first attempt. The loader waits until it needs the room before it tries again. It keeps completed rooms and the progress already shown. All three users of the decoder still share one pool.

In Chromium, a single interrupted library transfer recovered on the second request. Two dropped requests ended the attempt and kept the 2D page available. A missing file returned 404 and stopped after one request. The loader tests also cover cancellation, a lost response body, a temporary gateway error and a server that asks the client to wait.

## Seven openings

![The opening drawings for Photoreal, Cosmic cel, Field notes, Graphite noir, Silkscreen, Brushwork and Thermal print.](loading.webp)

![The same seven views once the study was ready.](rooms.webp)

[Time from pressing 3D in milliseconds](starts.csv) records one fresh Chromium visit per look on this Windows PC. Each visit used a 1440 × 1000 viewport, the study at 1:20 pm and the same avatar. The only module substitution fixed the random avatar choice. The public loading layer ran with `cinematic=live`. The screen captures above come from a separate browser process for each look. The host served the files locally.

The first nonzero stroke report came 0.82 to 1.26 seconds after the press. The room signalled ready after 18.94 to 24.09 seconds. The progress bar advanced through 31 to 35 values per visit and never went backwards. The longest gap between browser animation callbacks was 4.61 seconds in Brushwork. These are single observations with a screenshot during loading. They don't rank the looks or estimate phone performance. The long wait for the first rendered frame remains under W2.

## Repeat

Run `node --test test/coastal-model-loader.test.mjs test/static-light-cache.test.mjs`. The local study in `site-takeover-worktrees/tools/out/2026-12-28-changing-networks` contains `interrupt.cjs`, `visit.cjs`, `starts.py` and the seven browser traces. The interrupted baseline uses `a01ee1aab`. For the control, `open.cjs` uses the automation setting that omits the drawing. Repeat this check when changing an opening or introducing another look.
