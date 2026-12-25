# Which controls need a sound?

December 25, 2026 · `work/quiet-25` against `ffaf45425`

Pressing the appearance button five times and pressing Pause motion twice started seven identical wooden clicks on the CV. On the same visit after this change, the audio context unlocked and zero sources started. Ordinary buttons, tabs, disclosure controls and shelves have no generic click. The [listening page](../../../../_pages/sound-lab.md) keeps both versions of the retired press for comparison.

The Style slider gives a soft step at the start of a run. Each further change within 420 ms renews the quiet interval. A moving slider already making a rubbing sound skips the extra step. Both stay silent while music plays.

| First visit to the CV                         | Before | After |
| --------------------------------------------- | -----: | ----: |
| Seven ordinary clicks, buffer sources started |      7 |     0 |
| Six arrow presses 90 ms apart, Style cues     |      6 |     1 |
| Another arrow after a pause, additional cues  |      1 |     1 |
| Audio requests before Play                    |      0 |     0 |

[Playwright](compare.cjs) measured the same counts at 1440 × 1000 and 390 × 1000 in Chromium. It swapped only sound modules over the local Docker preview. Both visits also played a recording, changed Style with music on, turned effects off, paused music, reloaded and restored effects. Recorded source starts and cue counters do not measure the listener's speaker level.

![Style step before at left and after at right. The strongest band moves lower and the sound decays sooner.](style-step.webp)

Each trace spans 0.6 seconds. The lower envelope is relative to each sound’s own peak. For the actual levels, Chromium rendered each sound through the site’s output at 44.1 kHz and full volume. RMS covers the active span within 40 dB of the loudest 5 ms. The archived Before renders matched the original WAV files byte for byte.

| Sound      | Peak dBFS     | RMS dBFS      | Spectral centroid | Fall by 40 dB |
| ---------- | ------------- | ------------- | ----------------- | ------------- |
| Style step | −29.1 → −41.0 | −42.3 → −53.5 | 949 → 458 Hz      | 252 → 146 ms  |
| Slider rub | −37.4 → −43.4 | −51.1 → −57.1 | 1,514 Hz          | 110 ms        |

On the listening page the After button used a dark hover colour under dark lettering at noon and a light one under light lettering at night. Mixing 8% of the text colour into the card instead raised Photoreal contrast from 1.78 to 12.83 and from 1.37 to 11.10. All seven looks reached 8.01 or higher at those two hours in Chromium using the December 25 production snapshot with the local hover rule.

Repeat from the checkout with the local preview already on port 8080.

```powershell
$out = '.jekyll-cache/visual-qa/quiet'
$dir = 'artwork/concepts/looks/2026-12-25-quieter-controls'
node "$dir/compare.cjs" "$out"
node bin/render_site_sound.cjs "$out/archive" --interface --only=detent,rail --music=0 --tuning=before
node bin/render_site_sound.cjs "$out/shipped" --interface --only=detent,rail --music=0
magick.exe montage "$out/archive/detent.png" "$out/shipped/detent.png" -tile 2x -geometry +2+2 -background "#fff" -define webp:lossless=true "$dir/style-step.webp"
```

The PC keeps raw renders, screenshots and logs in `C:/dev/site-takeover-worktrees/tools/out/20261225-quiet`. These measurements cover desktop Chromium and a narrow viewport. The timbre on a physical phone remains a listening check.
