# Pause between two songs

December 28, 2026 · [H6](../../../../docs/todo.md) · [The earlier pause test](../2026-12-28-music-pause/README.md)

Play Brushwork, change to Field notes and pause almost immediately. I could hear the bowed note break off. At 24 ms the new guitar was still quiet. The player let the guitar fade for 230 ms and cut the louder instrument on the spot.

Both pieces now release from their current levels. Each release follows the straight segments the browser actually played between the twelve gain settings. If I choose a third song, the oldest one gets up to 18 ms to reach silence before the new one starts. I can cancel that start and come back to its first note. Hiding the page still cuts off the sound immediately.

## What changed in the recording?

[Before](before.csv) and [after](after.csv) use the same seven original recordings. For each piece I tried a normal pause. Then I switched to the next piece and interrupted the crossfade at six points. In one pass I paused and pressed Play 384 ms later. In another pass I chose a third song. The largest difference from the uninterrupted mix at the first sample of the interruption fell from 0.09406 to less than 0.00000002 on a scale where 1 is full amplitude.

All 49 pauses were silent from 240 ms through Play. After the return fade each sample matched the recording at the saved beat. The 42 quick changes also matched their new song after the fade. Separate checks stopped the sound immediately and cancelled a queued third piece for each of the seven transitions.

The [probe](render.cjs) uses the actual player and Chromium's offline audio renderer at 48 kHz. It decodes the MP3s before testing and holds the audio clock at each switch. These are mono measurements before master volume. They do not cover Bluetooth, download delays or which mix Sirui prefers.

The separate record-player fade test missed its timing targets in two runs while the 3D checks were active. One trace recorded zero gain for the first 710 ms. After the scene checks ended, all 53 sound tests passed and a second check of both record-player paths passed again. The traces do not establish why playback was late under load.

## Repeat on the PC

```powershell
$study = "artwork/concepts/looks/2026-12-28-return-to-music"
$env:OUT = ".jekyll-cache/return-to-music"
node "$study/render.cjs" before
node "$study/render.cjs" after
node --test test/coastal-music.test.mjs
```

The probe reads the earlier player from `132c0ae3a` and the current one from the checkout. It also saves four WAV excerpts of the Brushwork change for listening. The original PC traces and excerpts are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-28-return-to-music`.
