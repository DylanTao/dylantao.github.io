# The light on a shark mug

On December 25 Sirui noticed “weird kind of lighting” while hovering over the cup on the 2D desk. He also asked to see fewer shortcuts in how the site draws each look.

## Can I see the face?

![Two blocks of light over the eyes in the original view](before.webp)
![The mug on hover with its face visible below the lip](day.webp)

The two blocks stayed over the eyes as the mug turned. A second pair of panes floated on the coffee. The [earlier drawing code](earlier-light.txt) records how both worked in `70b197adc`.

I kept the third shark, lowered the viewpoint and let the glaze reflect the direction of the window or lamp. The coffee shader bends the viewing ray at the surface and estimates how much coffee the ray crosses before it reaches the floor or wall. The wall is approximated by a cylinder at the waterline. It is a local approximation of absorption, with a prefiltered room for reflected light. The pencil lines below use the coordinates of the clay. In the evening, the lighter strokes follow the lit side instead.

![Daylight graphite marks follow the rounded sides of the mug](pencil.webp)
![Chalk on the same mug after dark](chalk.webp)

The first lowered view cut the handle off during a turn. The camera now checks the turning radius against the space above the cup. It keeps the coordinates of the desk fixed so the stream still lands on the paper. On narrow screens, the handle and the words on the second slip have separate space.

## Where does the last drop go?

![A wet rim on paper with two drops gathering at the desk edge](spill.webp)

In a scattered splash the edge could pull some liquid back into a neighbouring cell after that liquid had already been promised to the next step. A clamp made up the difference. Applying the outflow limit after that transfer brought the residual from 8.766 to 0.026 cubic pixels out of 8,550. The last three bare-desk releases shifted by a frame. The paper timing stayed the same. See the [earlier bounds optimization](../2026-12-25-spill-cpu/README.md) for the identical replays before this correction.

## What did it cost?

A hot cup in the original hover redrew 92 times in 92 display callbacks over 1.61 seconds. A resting cup now draws the steam about 20 times a second. The three runs below each drew it 32 times in 95 to 97 callbacks over 1.61 seconds. Pickup, lift, slosh and drops still follow the display clock.

| Pour | Frames sampled | Mean of both wet passes as a share of their original area | Mean CPU time per frame | 95th percentile |
| ---- | -------------: | --------------------------------------------------------: | ----------------------: | --------------: |
| A    |            424 |                                                     30.6% |                 1.48 ms |          2.5 ms |
| B    |            430 |                                                     29.3% |                 1.53 ms |          2.6 ms |
| C    |            420 |                                                     29.4% |                 1.54 ms |          2.6 ms |

These are animation, simulation and submission times on the Windows PC in Chromium with D3D11, at 1440 × 1000 CSS pixels and device scale 2. The GPU runs asynchronously. Area is the fraction of the original quad submitted, not a timing estimate. The desktop mean cleared the 2 ms target. The slower frames still need attention.

I compared both cropped layers with full draws of the same state at seven points in a moving pour. Across the 14 buffer pairs, zero pixels with original alpha above 2/255 disappeared. Seven pixels differed by more than two channel steps, with a maximum difference of 12/255. The crop keeps earlier wet areas for the drying stain. Still mode can advance the entire spill at once and draws the full rectangle.

## Repeating the check

From the root of `main`, use the Docker preview on port 8080. Run `node artwork/concepts/looks/2026-12-25-coffee-light/probe.cjs after` for the current cup or use the label `before` for the two earlier mug and spill modules. The probe uses the current desk layout in both cases, turns on shader diagnostics and enables the mug's motion for this browser run. It writes frames and CSV data to `.jekyll-cache/visual-qa/mug-dec25/`. The original Windows captures, comparison script and timing logs are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-25-coffee-light/`. Browser sizes include a narrow phone viewport. No physical phone was measured.

The live layout check covered twelve widths from 320 to 1440 CSS pixels. At 1280 pixels the portrait could move under a stationary mouse after Escape and start the preview again. Closing now restores the portrait and returns focus from the mug to the record control. Deliberate movement can preview the record again.
