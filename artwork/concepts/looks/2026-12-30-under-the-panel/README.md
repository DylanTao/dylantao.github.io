# Two feet below the filters

December 30, 2026 · F42

The 768 × 1024 roadmap capture caught Duh behind the filter panel. The jog lifts the body above the planted feet. For a few frames, two legs seemed to hang from the panel.

| Previous crop                                       | With the current stride                              |
| --------------------------------------------------- | ---------------------------------------------------- |
| ![Two feet below the edge of the panel](before.png) | ![The same edge while the body is hidden](after.png) |

On a jog from (57, 955) toward (484, 124), the panel ended at 503.36 and the drawing anchor reached (296.49, 488.93). At that instant every opening started at least 20 drawing pixels below the lifted centre. I paused that pose in Chromium and compared the travel mask with a crop against the panel alone, then hid the character for a control. The new crop matched the hidden control byte for byte. The old crop left the feet in view.

The rule only takes effect on an outing with extended limbs. It reuses the pose and the rectangles already left after clipping. A view past the side of a panel or over its top stays open. The settled character had no blockers at (57, 955).

The [travel tests](../../../../test/duh-travel.test.mjs) cover three sizes, two overlapping panels, a lower body position, and side and top openings. A slow physical phone is still needed to judge the first entrance under load.
