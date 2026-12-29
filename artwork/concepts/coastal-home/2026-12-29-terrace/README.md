# The view past the record player

In the [drawing](../2026-11-19/listening-loggia-and-lift-02.png), both horns, the fire and the Pacific fit in one view. The lift stands between the right horn and the door in the built room. From the bench I can turn to see the water. I have to walk to the doorway to see the fire. I kept the open passage and the full lift landing.

![The bench facing the horns, a turn toward the opening, the sea beyond the seat and the fire from the threshold](turn.webp)

## Follow the joints

The floor looked like a single sheet of blue carpet. I tried four stone colours under the same sky. The darkest lost the edge of the stool shadow. The palest made the threshold hard to see. The warmer grey keeps a little olive next to the seat.

![The old floor and the cut limestone from the same seat](courses.webp)

Two joints line up with the first terrace course at x = −10.85 and −9.58 m. Eight staggered courses cover the 4.129 m to the back wall. I used the floor already under the stools and filtered each 4 mm joint over the width of the pixel. The finish at roughness 0.68 reads much like the 0.57 trial in this light and skips two lamp calculations per fragment. These images cannot establish a frame time saving.

## Two lamps in the glass

![The two reflections before and after the change, with the burnt orange cushion visible through the pane](glass.webp)

At night a white spot covered the cushion. Another sat above the horizon. I hid the pane for one frame. Both vanished. The shader that spreads a lamp across a reflection used a different minimum width from the one that set its brightness. Matching the widths took the bright centre out of each disc. I softened the reflection in this window a little further. The coating and the transmitted view stay the same.

In [two 46 × 46 pixel samples](lamps.csv), peak brightness fell from 249 to 105 on the horizon and from 232 to 131 on the cushion. Removing the pane entirely took those peaks to 68 and 121. A little reflected light belongs here.

## Repeat the turn

I used Chromium, D3D11 on an RTX 3080 Ti, Realistic at high quality, 1440 × 900 at DPR 1 and reduced motion. The bench eye is at (−9, 1.21, −8.18) m. Aim at (−12.17, 1.55, −7.49) with a 74° vertical field for the horns. For the glass use a direction of −2.45 radians from +z towards +x, elevation −0.1 radians and a 78° field. The two lighting times are 15:12 and 19:48 on October 16. The samples use weighted screenshot RGB on a 0 to 255 scale before WebP compression.

The rows in the table follow the original, the pane removed, the corrected width alone, the softer pane with the shinier floor and the final room after rebuilding the lighting. The original frames, rejected trials, ray hits, bake log, capture scripts and measurements are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-terrace/`.
