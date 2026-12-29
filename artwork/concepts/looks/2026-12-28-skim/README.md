# A second ripple

December 28, 2026 · [A1](../../../../docs/todo.md) · Windows PC · `work/skim-1228`, from `132c0ae3a`

At 8:10 pm the hand used to cross the bath once in every look. Watch the water below the palm. In Cosmic cel he now reaches early, waits, draws his hand back, then nudges the ripple again.

![The hand at three instants in Cosmic cel. Before, above, it reaches furthest in the middle frame. Below, it reaches early and the wake follows on the way back.](palm.webp)

Left to right, 3.7, 5 and 6.3 seconds. The reach in the first frame went from 9 to 17.9 cm. In the middle it went from 18 to 10.4 cm. These are matching crops from a fixed camera, with the lizard in the same seat and the clock stepped by a tenth of a second per frame.

![Seven curves of the palm's reach during the skim. Cosmic cel holds after a quick reach. Field guide tests the water first. Silkscreen holds the longest and Graphite noir draws twice.](reach.png)

Each row shows the [planned movement](../../../../assets/js/home-scene/pool-stroke.mjs) from zero to at most 18 cm inward. The dots mark the three frames above. Photoreal keeps the original stroke. Painted takes a little longer to pull back. Thermal starts back quickly and slows almost to a stop.

## What the water feels

The water responds to the measured velocity of the palm, 8 mm below the surface. Even in Cosmic cel, the hand moves continuously between the held drawings. When a visitor changes the look, the hand finishes its current stroke. In a separate Chromium run at normal speed the page had switched to Painted at 8.77 s, while the palm was still finishing Cosmic cel. It had adopted the next stroke by 9.78 s, at rest. The motion guard suppressed one sample during the change.

The [rig checks](../../../../test/pool-stroke.test.mjs) sampled all five figures in seven looks at 30 Hz. The fastest horizontal skim was 0.241 m/s, the largest wrist error was below 0.001 mm and the opposite hand stayed put. A separate test drove the water with one figure in all seven looks. After seven seconds the largest difference in water height at 30 or 60 Hz against 144 Hz was 0.026 mm RMS. No frame timing claim follows from these samples.

Run `node --test test/pool-stroke.test.mjs` from the checkout. The full frames, capture scripts, plot and test output stay in `C:/dev/site-takeover-worktrees/tools/out/2026-12-28-skim`.
