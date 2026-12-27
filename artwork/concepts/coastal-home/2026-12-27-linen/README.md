# Through the blue curtain

December 27, 2026

At 8:30 pm Sirui leaves the bath for dinner. In [the first walk](../2026-12-27-sight/README.md#at-the-landing) the door opened in time. The linen stayed where it was, right through his head.

![The same three instants before and after contact. The lower row shows the linen rolling over the shoulders and falling behind the walker.](through.webp)

I replayed the crossing in Chromium with the same walking root and camera position at all 66 samples. The frames here are about a quarter of a second apart. Above, the two drops respond to the air. Below, they also feel the head and shoulders. Both use the original 330 cloth particles, two draws and fixed rail.

## Starting halfway through

The first trial worked when the camera saw the whole approach. Opening the view while a head was already between the panels forced the fabric out in a single step. The hem opened wider than the doorway.

| Trial at the seam                                                               | Widest gap | Fastest sampled vertex |
| ------------------------------------------------------------------------------- | ---------: | ---------------------: |
| First contact trial                                                             |     1.76 m |              16.83 m/s |
| Replay the last part of the approach and distribute the push through the fabric |     0.92 m |               3.42 m/s |

These are measurements from the solver over the five walking profiles in still air. In ordinary crossings from both sides, the hem opened between 49 and 93 cm and returned to a gap of 4.8 cm. The [regression tests](../../../../test/onsen-noren.test.mjs) also check a rotated opening, the lighter fabric setting, the rail and a route on the floor below.

The contact shapes approximate the walking figure. They cannot resolve individual hands or loose hair. The cloth can still cover part of the body while it falls back. The visitor's Walk camera has no body attached to it. Enclosing and heating the bath remains a separate architectural question under W13.

Captures, trial code and measurements are on the PC under `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-linen/`.
