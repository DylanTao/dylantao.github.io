# Where did the fifth cube go?

## Question · December 27

Sirui asked why boba stayed in the cup and said “the interaction between ice and the dot can be better improved.” Both drinks already shed pieces. Could Duh knock them out of sight under the mug?

## One blow, two drinks

The same hit at step 25, with the mug in the same place in all four frames.

| Before                                                                | With the mug in the way                         |
| --------------------------------------------------------------------- | ----------------------------------------------- |
| ![Ice slides under the mug](ice-old.webp)                             | ![Ice travels around the glazed foot](ice.webp) |
| ![A pearl passes into the middle of the mug footprint](boba-old.webp) | ![Pearls roll along the outside](boba.webp)     |

![Distance from the mug axis to the nearest cube or pearl over 35 steps](contact.webp)

## What I kept

The foot has a radius of 30.24 CSS pixels in this view. Over the replay, the closest cube centre came within 19.31 pixels of the axis before the change and 55.03 after it. The closest pearl went from 1.08 to 42.52. [The trace](foot.csv) follows whichever piece is closest at each step. The cup widens above its foot and a cube can present a corner to the wall. I kept the curved contact surface and let grazing blows slide round it. A cube can still pass behind the cup.

I also moved some first-pour work earlier in the lift. Across [four desktop comparisons](timing.csv), the median of the slowest callbacks fell from 10.25 to 7.35 ms. The first wet callback moved from 3.65 to 3.45 ms at the median, but iced matcha went from 3.4 to 4.9 ms. The typical mean over the next 95 callbacks barely changed (1.33 to 1.36 ms). Under fourfold CPU throttling at 390 px, the two peaks fell from 38.5 to 35.9 ms for iced coffee and 36.2 to 32.4 ms for tapioca. Those are still long frames. M2 stays open.

## Evidence

Local main against `52cc29a15` on Chromium with an RTX 3080 Ti. `collide-pin.cjs` pins the layout offset and passes the same hit through `receiveDuh` for each drink, then advances 35 steps at 60 Hz. `run.cjs` uses real keyboard lifts at 1440 × 1000 and 390 × 1000 with alternating run order. These are six paired CPU observations, with no GPU timings or physical phone in the comparison. `pixels.cjs` checks both spill layers at two sizes for iced coffee and berry. All 24 contact and early flow frames matched byte for byte. Originals, scripts and intermediate trials live in `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-contact/`.
