# One change of look

On December 25 Sirui asked us to work through the list and “make sure we're not degrading quality as we move on to finish more things.” I followed one evening visit to the study. Would a choice in the glass panel change the page and the room together? At 390 pixels, could I still pick out the person, the desk and the bookcase?

## One change of look

I opened the 3D home at 11:28 pm in La Jolla and used the keyboard to change the Style slider. In the original Brushwork trace, the page had finished fading by 1.10 seconds. The room began its own fade at 4.01 seconds. Someone waiting in between saw the new page with the old room.

The slider now keeps the previous picture over the canvas while the new drawing settles. A small ellipsis appears inside the thumb if the wait exceeds 200 ms. The browser captures the old page with the cover up, then captures the new page with the cover removed. Closing the panel leaves the choice in place. Reversing it cancels the choice. A reversal after drawing has begun keeps the cover up until the first restored frame.

| Brushwork, time from the first key |   Before |  Together |
| ---------------------------------- | -------: | --------: |
| Page transition starts             |   0.30 s |    3.23 s |
| Browser has the new page           |   0.41 s |    3.43 s |
| Drawing at that instant            | Graphite | Brushwork |
| Second fade starts                 |   4.01 s |      None |

These are individual Chromium traces on the desktop. The first use of Brushwork still takes seconds. This test measures the order of events. Frame rate needs a separate test. All seven stops reached the browser's new capture with the chosen drawing. Without native view transitions the existing scene dissolve remains available. The reduced motion and pause controls keep their immediate change.

## The study at night

Each pair shows the previous drawing on the left and the selected drawing on the right. The phone width is emulated. The camera and hour stay fixed while the figure can move.

![A pale grey study beside its violet evening drawing. The light follows the shape of the desk.](field-guide.webp)

**Field notes.** The same paper grey occupied the whole study after dark. The new pigments follow daylight and the light reaching each surface. Shadow takes a lavender pen. Warm highlights pass through to the wood. The first trial left green dots on the face. I narrowed the plant rule so that warm skin and timber no longer qualify just because their green channel exceeds the average of red and blue.

![The chalk contour of the face and chair becomes legible against the shelves.](pencil.webp)

**Graphite noir.** The unlit contours carry a little more chalk. The strongest line stays at the same weight. The drawing still thins out into the page paper. Silkscreen keeps its intentional white border.

![The person, shirt and two monitors separate in the revised heat print.](thermal.webp)

**Thermal print.** Three versions ran on one camera and avatar. In the first capture, 8,005 of 131,760 pixels reached near-white (red at least 240, green 230, blue 180). Compressing the top of the palette brought that to 253. A fine line at the hottest boundaries brought it to one. I chose the third after looking at the face beside the screens. The counts describe this frame only. The meter, heat model, readings and contour intervals are unchanged.

## A gust through the curtains

![Two curves reach almost the same height, with the second peak four steps later.](hem.svg)

The first experiment lowered the weight of the fabric alone. It stretched farther under the same air pressure. Easing both loads together kept the full hem within a centimetre of the ordinary peak. It took four extra steps of the 30 Hz simulation to get there.

| One strong test gust         | Mean travel at the peak | Time of peak | Maximum constraint error |
| ---------------------------- | ----------------------: | -----------: | -----------------------: |
| Ordinary                     |                 1.165 m |       1.90 s |                    0.150 |
| Lighter fabric alone         |                 1.407 m |       2.03 s |                    0.211 |
| Lighter fabric and wind load |                 1.158 m |       2.03 s |                    0.094 |

[Every step of the two curves](hem.csv) measures mean absolute displacement perpendicular to the rod across the bottom row of 33 points. The doorway test uses the house's own wind and keeps its separate 0.08 limit. The simulation steps, supports, rail travel and wind clock are unchanged. In a seven-second bath test the centre of the mist stayed at 0.139 m instead of 0.182 m, with 210 steps and the same source. Graphite uses this treatment for the glass-front panels, bedroom linen, bath curtain and mist.

## Duh

The last remaining references on N9 were the [movement and performance review](../2026-12-25-rooms-contrast/README.md#the-music-buttons), [clearance on phones](../2026-12-24-duh-crossing/README.md) and the earlier fixes to travel. The focused checks covered a head pat, repeated clicks, a throw, autonomous movement, a canceled touch, sleep and wake, keyboard control and reduced motion. The two mouse-only tests ran on desktop. The separate touch test ran on an emulated phone. The life tests also check that two throws to the same side teach Duh a preference and one throw to each side does not.

## Reproduce

From the repository root with the Docker preview available, run the following commands. The evening probe uses the real slider with native view transitions. It records event times and checks the 1440 and 390 pixel layouts. Use the final argument `before` on a preview of the earlier revision to record the old sequence without the new assertions.

```powershell
$study = "artwork/concepts/looks/2026-12-25-one-turn"
node "$study/evening.cjs" .jekyll-cache/visual-qa/one-turn/replay
node "$study/hem.mjs" .jekyll-cache/visual-qa/one-turn/replay
node --test test/graphite-motion.test.mjs test/duh-life.test.mjs test/thermal-field.test.mjs
```

The two cancellation cases run in `test/visual/desk-scene.spec.js` under “the page and a settled drawing share one fade”. Timings, source trials, the three-plate comparison and full captures are in the local archive under `tools/out/2026-12-25-one-turn/`. Physical phone performance remains a separate check.
