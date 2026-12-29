# A seat at the turn

December 29, 2026 · [Listening counter](../../../../docs/house-drawing-review.md)

From the lift the seat and its back had much the same tone. I could pick out the lamp and the leather cushion before I could tell where to sit.

![From the aisle and then the table. On the right the seat edge and the narrow channels in the back show against the lighter olive cloth.](seat.webp)

The [banquette finish](../../../../assets/js/home-scene/deferred/listening-seat.mjs) keeps the existing pile. It brings the dark seams back into view and shades the crease where the seat meets the curved back. The records and the saddle leather keep their own colours.

## Keep the route open

![Looking toward the speakers and lift, then turning towards the terrace with the curved seat on the right.](turn.webp)

The stone return already screens the lift from the fire terrace. Sitting against the curve gives a view of both horns. One turn brings the sea into view. I would keep that opening and let the back of the bench make the sheltered corner.

The nearest stool back and the round table leave 70 cm between their bounding boxes along the room's long axis. That is a furniture measurement. It leaves little reason to add a divider beside the stool. The [decoded model check](../../../../test/listening-seat.test.mjs) compares the vertex positions, baked light and neighbouring finishes before and after.

## Five views at 4:15 pm

I used the December 25 light and the same five cameras at 1000 × 675 in the browser. In the closer view, a patch on the left of the backrest went from 67 to 90 on the mean RGB scale of 0–255 (x 195–385, y 210–317). Facing the speakers, only two colour values changed, each by one level. The room picked different offscreen avatars on the two visits, so I did not use the scene totals to infer a speed change. The finish reuses four meshes and their shared material, with no additional texture or frame update.

The raw photographs, reports, source measurements, earlier texture idea and browser script `study.cjs` remain in `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-listening-material`. Both visits used the locally served house with the controller from the integrated source. The second visit applied the finish as the listening detail arrived.
