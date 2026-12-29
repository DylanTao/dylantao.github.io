# The light inside the shade

From the door I could see a pool of light on the bedroom wall. From the chair it looked as if the oak had a light under it and someone had put an egg on top.

![At two in the afternoon, from the chair and from the bed. On the left the lamp is dark. On the right the light comes through the linen and the side table has its wood colour back.](linen.webp)

## What changed

The bulb sits inside the fabric. The surface faces out, so the bulb could light the wall behind it while leaving the fabric in shadow. Giving the whole shade a stronger glow washed away its shape at bedtime.

The middle of the oval is closest to the bulb. I let that part glow more brightly and kept a warm edge at the ends. The light reaching the rest of the room now uses 40% of the old power, including the bounce from the walls. The linen follows the same dimmer as the room. The brightest setting brings up the light for reading. It falls as the curtains close.

![The same view from the door shortly before bed and during sleep. The glow under the chair falls away and the curtains cover the glass.](sleep.webp)

## What it costs

One strip of 256 samples, with smaller versions for distant views, carries the folds across the existing globe. It is a shading approximation. The light stays at the same point. There are no additional lights, triangles, draw calls for a second shade or external texture files. The first scene budget rose by 878 bytes to 4,187,499 of 4,194,304 bytes in the repository test.

![The same chair and shade in Cosmic cel, Field notes, Graphite noir, Painted, Thermal and Silkscreen.](looks.webp)

Chromium visited all seven looks, then returned to the first. Each time the bedroom had one bound diffuser. The test in `test/coastal-practical-anchor.test.mjs` also checks the dimmer, a material swap, reused texture coordinates and disposal. The signed lighting cache rebuilt with 748,223 triangles. Frames and measurements are on the PC in `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-window-chair/`.
