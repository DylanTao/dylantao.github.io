# The turn from the lift

December 28, 2026 · [A11](../../../../docs/house-drawing-review.md) and W12

Coming up from the beach I kept looking straight ahead. The lift opened to my left and carried me out sideways. I found myself looking into the back of a wooden speaker.

![The ride, the upper stop, a turn with the left arrow and a view down the aisle toward the opening.](landing.webp)

A turn of about 67° brings the lamp and the aisle into view. At 90° I can see the terrace beside the post. The horizon stays where I leave it. The status line now reads “In the lift” during the ride and “Terrace to your left” when I face the speaker on the landing. I kept the speaker in place. The line across the back led to [a closer look at the walnut](../2026-12-28-wood-turn/README.md).

## Crossing the sill

The speaker, the table and the fire outside all share a lighting group. The room’s stone paving ends at the doorway. The location line now follows that edge, the same one the record player uses for the sound of the room.

![Four views at 320 pixels. The landing direction clears on turning. Crossing the doorway names the fire terrace. Stepping back returns to the Speakeasy.](small.webp)

The [browser check](landing.cjs) uses the lab placement hook in the test browser to reach the beach. Walk, call, boarding, E to ride and the left arrow use the public controls. The keyboard still has focus after the call. The rider stepped off at (−12.11, 0.001, −9.32) with the original heading. A second placement lined the walker up at the sill, where W and S crossed it both ways. A [separate check](../../../../test/coastal-walk-native.test.mjs) walks the entire turn in both directions on the exported floors.

At 1280 × 800 the line had 312 px. At 320 × 844 with touch emulation it had 274 px. Every checked caption fit on one line in both windows. The smaller visit started on the top landing. Neither run reported a browser error.

```powershell
$probe = "artwork/concepts/coastal-home/2026-12-28-upper-turn/landing.cjs"
node $probe ".jekyll-cache/visual-qa/landing/desktop" --check
node $probe ".jekyll-cache/visual-qa/landing/phone" --check --direct --w=320 --h=844
```

## Sun across the curved seat

![The view from the same doorway on November 19 at 1:10 pm, 3:04 pm and 4:50 pm. The brazier stays below the horizon.](hours.webp)

The [November study](../2026-11-19/listening-loggia-concept-and-build-15.webp) shows a bright floor. I stood in the middle of the opening between the [built jambs](../../../../bin/coastal_listening_bar.py) at (−10.875, 0.001, −10.04). At 3:04 pm a shadow crosses part of the seat on the left. The right cushion catches the sun. A narrow shadow also crosses the upholstery. I would keep the light moving across the bench and leave the rock alone.

The eye was 1.60 m above the paving, yaw 2.52 radians and pitch −0.34. These are three fixed times in the scene lab. The exact November camera was unavailable. The local `2026-12-28-upper-turn` archive holds the original frames, landing coordinates and scripts.
