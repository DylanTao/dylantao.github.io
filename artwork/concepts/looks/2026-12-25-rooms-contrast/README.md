# Where the next key lands

December 25, 2026 · F33, K2, A6 and F12 · [The earlier loading panel check](../2026-12-25-glass-contrast/README.md)

On the phone, which room is above Cave study? The wide house drawing puts Supper gallery there. The list puts Guest bathroom there. The arrow keys always followed the house, even when the visitor was looking at the list.

![The first full-screen map divided floors into two columns and left a gap under the entrance.](before.png)
![The revised map puts Cave library beside Cave study and Guest bathroom above it.](rooms.png)

## Three independent readings

- **Visual.** The first full-screen list left half a column empty below the entrance. The phone now pairs rooms within a floor, just as it does on the homepage. The next heading starts 12 px below the row above it. The description can still continue below the fold. After scrolling to the end its entire text fit in the panel in every phone capture.
- **Visitor.** Up from Cave study now goes to Guest bathroom. Right reaches Tea garden, and Left then Down returns to the study. The wide drawing retains its original arrows. While testing Back, the camera kept trying to read the ID of a shot it had just released. A return now follows the orbit of the embedded view. A browser test checks that the move begins and ends in the study.
- **Rendering.** The first probe counted a label underneath the pinned locator and missed the floor headings. I measured again at the focused room and both scroll limits on the phone. The script excludes the portion behind the locator and samples the headings, room names, visible title and description. The sticky locator, icons and travel controls are outside this measurement.

## Can I still read the map?

Three background samples per view in Chromium on the RTX 3080 Ti. I hid only the sampled glyphs and measured their computed ink against the composited pixels inside each text rectangle, with a one-pixel inset. Each cell gives the lowest ratio across the samples. Both widths were 1,000 CSS pixels tall.

| Look and local time     | Card 390 | Full screen 390 | Card 1440 | Full screen 1440 |
| ----------------------- | -------: | --------------: | --------: | ---------------: |
| Brushwork, 12:30 pm     |     8.23 |            7.97 |      8.23 |             8.23 |
| Brushwork, 11:28 pm     |     8.42 |            5.19 |      8.42 |             4.97 |
| Graphite noir, 12:30 pm |    12.32 |           12.32 |     10.99 |            10.99 |
| Graphite noir, 11:28 pm |     9.45 |            9.45 |      6.72 |             6.72 |

Graphite keeps its opaque paper. Brushwork lets the moving scene through. None of the 16 panels overflowed horizontally. A separate full-screen run at 1440 px in Brushwork at night, without screenshots, sampled 151 moving frames each before, during and after opening Rooms. The rolling median was 32 ms each time. The 95th percentiles were 47, 34 and 35 ms. One sequence on this machine cannot establish a speed change or predict phone performance.

## The music buttons

![A press used to leave the stage offscreen and the musician idle.](idle.png)
![The same song now brings Duh and the mandolin back into view, with Stop still visible.](playing.png)

The [street dance](../2026-12-24-duh-crossing/README.md) was the first motion review. This time the buttons themselves mattered. A scripted click could start the mandolin while the stage stayed in place. A real press after scrolling to the button left the stage above the viewport. The studio now brings the seat into view before inviting Duh over. A second song or Stop cancels a pending invitation. The studio is a silent rehearsal.

The [studio](/duh/studio/) review covered six activities, four small gestures and five music choices at 390 × 1000 in Chromium touch emulation. All 1,350 sampled frames contained visible ink. The wider crop for climbing keeps the climb in frame. The banjo’s light round body separates it from the mandolin. The sway reads through the weight shift, and the deck through the hand reaching down. All five music trials ended with the exit pose. These are recorded observations from the simulated viewport. Sirui’s own assessment is still his to make.

The [sample table](readings.csv) records the 48 contrast checks. The original scripts and full captures are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-25-rooms-contrast/`. Open `replay.html` there to scrub the 15 performances at their sampled times. The replays show the character canvas against a plain background. The page captures above retain the stage and controls.
