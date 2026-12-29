# Who can see the turn coming?

December 28, 2026 · [B1](../../../../docs/todo.md) · [Not A Good Driver](../../../../_projects/not-a-good-driver.md)

The original page invited me to pick a role. It took three cards to describe the choice, then a diagram to show where everyone was. There was no way to try it.

| At 1280 × 890  |                                                                                                                        |
| -------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Before         | ![Three paragraphs occupy most of the window above the diagram.](before.png)                                           |
| From the ridge | ![A small orange car goes around a bend above the sea. The complete drawing, controls and caption now fit.](ridge.png) |

## What the passenger can see

![From the passenger seat the driver’s sleeve and wheel are on the left. The outside of the turn comes much closer.](passenger.png)

I drew a bend and gave the car a path that runs close to the outside edge. Both seats look along the car’s direction of travel, from opposite sides of the car. The lookout uses an elevated projection of the same road. You can stop at the bend and trade places. The hanging orange swings as the wheel turns. All movement follows the slider.

This is an original illustration of the idea behind Sirui’s VRChat project. The geometry is illustrative. The page retains the original teaser, diagram, link to the world and note about the missing historical recording.

## From the front gate

![In the clifftop entrance menu, Drive the cliff road opens the lookout drawing with the controls in view.](arrival.webp)

From the [clifftop entrance](../../../../_includes/home/world_controls.liquid), open Rooms again and choose **Drive the cliff road**. I chose the gate because you can see the coast as you arrive. The link goes to the question above the drawing. The test followed the link by touch at 390 px and keyboard at 1440 px. Both landed with the car in view.

## Grabbing the car

![A mobile lookout. Moving the car back along the curve moves the slider from the middle toward Approach.](drag.webp)

I could see where the car was headed from the ridge, so I tried to move it there. Now you can tap the road or pull the car by its nose. The grab keeps the distance between your finger and the centre of the car. The seats still share the slider, which works with a keyboard.

On a 390 px touch viewport I moved the car to 19%, then scrolled 81 pixels from the road. The car stayed at 19%. A tap on the sky did nothing. Both Chromium and WebKit kept the position through both seats and the original map. [The four-width check](../../../../test/visual/navigation-motion.spec.js) also lets go over the sea.

## Checks and limits

In the local preview I compared the same section on the earlier page and with the new Kramdown output, Sass and module. Chromium covered five widths from 320 to 1440 px, seven looks and two themes. WebKit covered the 390 px touch view. Keyboard and touch both kept the selected position through a change of viewpoint. Printing and disabling scripts restored the original diagram and three role descriptions. The drawing has no animation loop and the script costs about 4.3 KB compressed.

The first draft left colours from the previous look along a fractional horizon. Painting the whole sky before the water fixed the seam. In Graphite the selected viewpoint also needed an outline because that look removes shadows.

Local branch `codex/local-1228-craft-deep` from `a34f6ade1`. Full frames, comparisons, scripts and logs stay on the PC in `C:/dev/site-takeover-worktrees/tools/out/2026-12-28-craft-deep`. The separate route from the 3D house and the larger series of craft worlds remain open.
