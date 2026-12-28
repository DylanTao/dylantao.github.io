# Wire and cloth

December 28, 2026 · A1 · Silkscreen

![At the desk at 2:45 pm, before and after](desk.webp)

At the other end of the room, a dark cutout can carry the pose. From his chair, the same shape swallowed his face, his hands and the keys he was reaching for.

The first pass gave him the daylight inks. His shirt turned blue, so did the wire frames of his glasses. In the finished print the narrow line takes the dark ink. The shirt has room for a field of blue inside its edge. The shader uses the same four nearby samples that already cut out the shapes of the room.

![Five views. The first row is the original. The second has flat colour. The last picks out the fine lines.](proofs.webp)

The change is confined to nearby figures in daylight. Dark cloth loses its colour first as the visitor steps away. At seven metres the figure is back to one silhouette. At night the lamp still decides where the light ink goes.

![The two night views at 8:15 pm still use lamplight](evening.webp)

## Check the print

- Chromium, RTX 3080 Ti. At 14:45 the changed area fits inside the seated figure at both 1100 × 690 and 390 × 844. All five phone portraits match the selected proof.
- Both night bath frames and 23 views on the way into and out of the water matched the earlier render pixel for pixel. The shader still draws in the same five inks on paper.
- The [WebGL test](../../../../test/coastal-transport-rendering.test.mjs) prints swatches of the actual hand, sleeve and hair colours under one dim light, then checks a longer view and the lamp at night.

The complete captures and trials are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-28-screen-figure/`. The physical clothes, poses and routine stay as they were. The comparisons use the same head at each step.
