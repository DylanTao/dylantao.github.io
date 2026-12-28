# Before the first drop

December 27, 2026 · M2 · compared with `f95d1ebf6`

![A lift and spill for four drinks. Clockwise from top left, iced coffee, Americano, matcha and berry tea.](lift.webp)

The first drop of iced coffee takes about thirteen frames to reach the paper on my desktop. In a narrow window with the CPU slowed down, I sometimes got only five. The picture stuttered twice, once on the lift and again when the liquid landed.

## The short fall

At the start of a pour the simulation needs to know where liquid can run off the front edge. It can fill in the rest of the surface as the drops fall. I kept the same sequence of random values for the paper fibres and the grain of the desk. The edge samples come first, with their places in that sequence reserved. A missed prediction about the first landing costs a little work. It never puts a drop on the desk.

I tried preparing the whole solver early. The first wet step was sometimes cheaper, but I could see a new pause while lifting the mug. I also tried keeping the desk's last measurements until its size changed. A sleeve can slide without changing size. The cup now checks the sleeve and the paper each time it goes up. On a settled desk the pivots stay put. Only a change of colour needs another canvas read.

## What changed

In [eight pairs of keyboard lifts](timing.csv) I reversed the running order after each pair. These are Chromium CPU times on the Windows desktop with the RTX 3080 Ti. They exclude GPU execution.

| Median CPU time in ms                                        | Before | After |
| ------------------------------------------------------------ | -----: | ----: |
| Set up the liquid grid, 1440 px                              |    3.4 |   1.5 |
| Longest callback before contact, 1440 px                     |    5.9 |   4.4 |
| First wet callback, 1440 px                                  |    3.1 |   2.7 |
| Longest callback before contact, 390 px with 4× CPU slowdown |   36.1 |  22.0 |
| First wet callback, 390 px with 4× CPU slowdown              |   25.7 |  20.3 |

Five wide pairs, two slowed narrow pairs and one narrow pair at normal speed. In that last pair the first wet callback took 3.6 and 3.0 ms. The biggest win was before the first splash. The berry drink at desktop width went the other way on landing, from 3.0 to 5.5 ms. Over the next 95 frames the median of the five desktop means rose from 1.421 to 1.636 ms. The 2 ms first contact target remains open. I still want a laptop trace and a real pour for comparison.

## The same liquid

I replayed five seeds at three cell sizes, with zero to seven frames of preparation, different time steps, changes of paper and a drop aimed off the table. Across 11,520 steps the liquid, paper mask, dampness, pigment, ring, meltwater and drops at the lip matched the earlier version exactly.

On the RTX, 24 fixed-clock images matched byte for byte. Those cover both canvas layers on the first three wet frames of iced coffee and berry tea at two sizes. Both layers stayed clear during the fall. The [spill checks](../../../../test/home-desk-spill.test.mjs) also keep the two original drip points for one seed. The [lift check](../../../../test/visual/desk-scene.spec.js) moves the sleeve eight pixels and reads the actual edge sent to the liquid.

Scripts, baseline modules, other trials, timing traces and images are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-wet-frame/` on the PC.
