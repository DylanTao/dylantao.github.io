# A railing and a row of books

## How much ink does a phone need?

On a small screen the sun took the left edge of the mezzanine with it. Downstairs the library had the opposite problem. The gaps between the books were black enough to join several spines together.

![The original phone view. The upper railing almost disappears into the afternoon sun.](before.webp)

![First trial with a whole pixel of ink. The upstairs rail returns and the furniture downstairs fills in.](bold.webp)

![The same view with a lighter line on distant shapes. The blue chairs separate and the railing stays in view.](whole.webp)

The printer asks twelve places around each pixel how far away the next surface is. On the small card, all twelve could land on the same pixel. The first trial moved the outer eight out to their neighbours. Three reviews picked the lighter trial over that heavy line. They also raised two questions. Would the monitor marks fade into the paper? Would the line jump as we move closer?

## From the stairs to the desk

![The view from the stair. A dark line follows the chair and the edges of the bookcase.](study.webp)

![At the desk the thin lines on the monitor are lighter than its frame.](close.webp)

We kept the twelve readings. Each depth goes with the centre of the pixel that supplied it. For distant shapes, let the paper show through the ink. As we approach, the four inner readings gain weight gradually. A break in depth still earns the darkest line. Give a seam between two objects 76% of that weight, up from 68% in the lighter trial, to keep the monitor marks distinct. Only Cosmic cel changes.

## What we checked

December 10 at 2:15 pm in La Jolla. The original is local revision `ba6668602`. For the phone views, Chromium used a 390 × 900 viewport. At 1× the home occupies 350 × 352 pixels. In the rectangle from (48, 105) up to but excluding (341, 395), 1.39% of the original pixels fell below 0.04 linear luminance. The heavy trial gave 16.66% in the lab. The final public view gave 3.81%. In the study, the share below 0.013 on the bookcase, (156, 118) to (271, 252), fell from 15.42% to 5.20%. These are readings of the original PNGs. The lab adds controls below the picture.

At 1× and 2× we took the public Rooms menu from Whole home to Cave study, Living floor and back. The labels followed the room, focus returned to the canvas and the page fit the viewport. A separate 960 × 600 series followed the study camera from a radius of 4 m to 1.25 m and back in 25 steps. The sampled frames kept the chair, monitor and shelves distinct. The smallest marks on the screens still merge in the wide shot.

## Cost of the print pass

The table gives milliseconds on an RTX 3080 Ti at 1024 × 650 in Chromium with ANGLE D3D11. Two compiled shaders took turns on the same scene. We dropped eight warmup readings, then kept 100 GPU timer readings per version and view.

| View        | Median before | Median after | 95th percentile before | 95th percentile after |
| ----------- | ------------: | -----------: | ---------------------: | --------------------: |
| Whole home  |         1.590 |        1.594 |                  2.207 |                 1.971 |
| Cave study  |         1.900 |        1.985 |                  2.287 |                 2.583 |
| At the desk |         2.010 |        2.096 |                  2.669 |                 2.679 |

The first two runs had 32 readings per version in each view. One had a study 95th percentile of 4.03 ms, the next 2.34 ms. The longer run reversed the order and is shown above. The extra work is small at the median here. These measurements cover the print pass on one desktop. Phone density was emulated.

The PNGs, camera path, trial shaders, scripts and timer records are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-cel-scale/`. See `phone.cjs`, `rooms.cjs`, `zoom.cjs`, `pixels.py` and `repeat.cjs`. The timing runs are in `bench`, `idle` and `repeat`.
