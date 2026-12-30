# Around the handle

![At the finish, the original grip and the new one. The bottom row shows the other two figures.](hands.jpg)

The wrist bent down at the finish. Rolling the bar as it clears the knees helped, but a close view showed that four figures had open hands poised above the bar. Checking the distance to the palm had missed the direction of the fingers.

The figure with finger joints uses them. For the other four, the first stroke makes a single copy of the skin. The fingers curl around the rubber in each hand's own coordinates. The thumb folds back. Frames reuse that shape, the ink outline follows the skin and leaving the rower restores the original hand. No model file changes.

## What moved

Across both arms on all five figures, the largest difference between forearm and palm pitch dropped from 60.53° to 7.94°. The largest angle in three dimensions fell from 72.67° to 53.05°. The forearms still turn out to the sides, especially at the catch. The lizard's left hand at the catch actually turns a little farther sideways. The smallest figure has a thin thumb profile at close range.

[Six phases](phases.csv) show the change on both sides. The grip test also checks for contact below the handle's centre through the full stroke. Four figures without finger bones reach under it by at least 9 mm at six or more vertices per hand, within 3 mm of the rubber. Their deepest compression was 0.97 mm. The articulated figure stayed below 1.84 mm. The checks include releasing the grip, switching to the bike and disposing of the cached skin.

## Recheck

Run `node --test test/rowing-grip.test.mjs test/rowing-clearance.test.mjs` at the root. In a scratch directory run `node <path-to-this-directory>/probe.mjs after`. The probe uses the rig and room in its own checkout and writes the angles beside the working directory's other outputs. Use the same probe in the same relative location at `1bc34b805c` with `before`, then run `python <path-to-this-directory>/report.py` where the two JSON files live. The six named samples include the finish between clock ticks. The full sweep adds 121 samples at 48 Hz for each hand.
