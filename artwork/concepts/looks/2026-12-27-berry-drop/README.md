# The first drop of strawberry tea

December 27, 2026 · M2 · Windows desktop · compared with `7471f9e9f`

![Eight pairs of pours. The first wet callback took between 2.7 and 3.4 ms before, then between 2.3 and 2.7 ms with the work spread out.](pairs.svg)

The [last comparison](../2026-12-27-wet-frame/README.md) caught one berry pour that took 5.5 ms on landing. Drawing had already slowed down before the splash. That time never recurred in eight more pairs of pours.

I used the last part of the fall. Once the paper, wood grain and likely point of contact are ready, a spare frame gives the browser one of three functions to prepare. A zero-length step moves no liquid. A zero-volume drop leaves no mark. In a short fall the real drop lands immediately, even if no spare frames came along.

## Where the time went

I alternated the order within each pair in fresh Chromium sessions. These are medians in milliseconds on the RTX 3080 Ti desktop at twice CSS resolution. The clock covers the mug's JavaScript callback, including WebGL submission. GPU execution can continue after it returns.

| Strawberry boba at 1440 px               | Before | Prepared in flight |
| ---------------------------------------- | -----: | -----------------: |
| Longest callback before contact          |   5.00 |               4.50 |
| First wet callback                       |   2.95 |               2.50 |
| Fluid step inside that callback          |   0.80 |               0.50 |
| Texture preparation inside that callback |   0.40 |               0.40 |
| Mean over the next 95 callbacks          |  1.273 |              1.241 |

![Strawberry boba, iced coffee, matcha and Americano after the pour. Keyboard focus stays with the cup.](drinks.webp)

I repeated the comparison with the final files and four drinks. At desktop width all four landed faster. The median went from 2.90 to 2.35 ms. The 2 ms target is still ahead.

At 390 px with fourfold CPU throttling, the first drop had five to seven frames in the air. Two berry pairs, a matcha and an iced coffee gave mixed results. Median first contact went from 20.45 to 19.30 ms. One berry pour got slower, from 20.2 to 22.3 ms. The median of the following 95-frame means rose from 5.86 to 5.92 ms. I would check the laptop and a physical phone before drawing a conclusion about slower machines.

## Same liquid

Across 21,600 steps the two solvers agreed exactly on height, paper, dampness, pigment, rings, clear water and the drops at the edge. The replay varied the seed, cell size, desk layout, time step and zero to fourteen frames of preparation. In a separate fixed-clock replay, the tint and reflection canvases stayed clear before contact. All 24 image pairs matched byte for byte across berry and iced coffee at two canvas widths on the first wet frame and one and three frames later.

[Download the timing rows](pairs.csv). The berry series covers the initial trial. The other two series compare the final files. The replay scripts, raw frame times, earlier attempts and pictures are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-berry-drop/`. The repeatable local solver check is `node --test test/home-desk-spill.test.mjs`. A real pour remains an external check.
