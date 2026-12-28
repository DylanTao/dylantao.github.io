# The reply after switching sound off

December 28, 2026 · Interaction sounds

Turning off interaction sounds could leave the last note playing over the music. An impatient off and on could also let a delayed response to the old gesture start playing again. A reply now fades over 18 milliseconds. Its source stops after 20 milliseconds. Switching effects off or pausing motion also cancels the invitation to play a note that is still loading. The music and the film keep their own timing.

[The recordings, measured every 10 milliseconds](replies.csv) compare Chromium's Web Audio output for a score alone, the same score with its arrival reply and a third mix with the switch off 101.33 milliseconds after the start. Subtracting the score isolates the reply. The values below are the root mean square of that difference from 140 to 800 milliseconds. The graph used one channel at 48 kHz.

| Look       | Before the fix | With the fade | Music alone |
| ---------- | -------------: | ------------: | ----------: |
| Photoreal  |        0.01870 |             0 |     0.01431 |
| Silkscreen |        0.00953 |             0 |     0.02727 |

Photoreal takes the reply from a second recording. Silkscreen takes the phrase from the music itself and shapes the attack. Both now return to the music alone. This checks when the note stops. The balance and phrasing still need Sirui's ear.

## Repeat

Run `node --test test/coastal-music.test.mjs test/site-sound-silence.test.mjs`. The browser test switches off effects and pauses motion in a running room. It checks that only the short reply is stopped. The local archive in `site-takeover-worktrees/tools/out/2026-12-28-quiet-replies` holds `mute.cjs`, the offline rendering script, and the two sets of measurements. The control used `b466669a3`.
