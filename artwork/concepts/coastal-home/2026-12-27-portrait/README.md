# Beside the chair

December 27, 2026 · 3D-A

On a phone I could see the back of my chair more clearly than my hands. Moving round to the side opened a gap between the two sleeves. I could see a book in one pose and the keyboard in another.

![Two pairs at 390 by 844. In each pair the original view is on the left. The new one on the right separates the wrists over the keys and shows the pages above them.](desk.webp)

The [typing fix](../2026-12-27-sightlines/README.md#the-desk) keeps the hands on their original paths. This change moves only the [portrait camera](../../../../assets/js/home-scene/hour-shots.mjs). The two wrist joints in the afternoon pose used to sit 17 px apart vertically. Now they sit 29 px apart. While reading, that gap went from 18 to 33 px. The near shoulder no longer hides the far forearm. The reader still looks down and the pages have little detail.

![At 23:30 in a taller window, the old camera looks past the back of the head. From the new angle the two forearms and the key rows separate.](night.webp)

## The cost of the view

![A camera close to the front of the desk puts the lamp over the hands. The next two views clear the lamp. The right image includes more of the shelves and the footrest.](positions.webp)

The clearest face was a poor guide. From the front the lamp obscured the work. A smaller move left the lamp out but brought another 580,000 triangles into the render. The last two cameras are 14 cm apart along the wall and 8 cm apart in height. Their aim and lens also differ. I kept the right one.

I switched among four views in forward then reverse order on the same warm scene. Each visit settled for 1.35 seconds before a 2.25 second sample. Standard quality in Chromium, 390 × 844, the October 23 afternoon light, one figure and ordinary motion. The counts below are two samples per view. A different moment can show different moving objects and shadow passes.

| Camera            | Draw calls |           Triangles | Median frame interval | 95th percentile |
| ----------------- | ---------: | ------------------: | --------------------: | --------------: |
| Back of the chair |    314–316 | 1.435–1.441 million |                 16 ms |        18–20 ms |
| First side view   |    451–452 | 2.018–2.020 million |                 16 ms |        19–20 ms |
| Final side view   |    320–322 | 1.427–1.433 million |                 16 ms |        19–21 ms |

These are browser frame intervals on the PC. They do not establish a speed gain or phone performance. The cost of the final view was close to the old one here. The separate reduced-motion checks used 390 × 844 for work and reading, and 390 × 1000 for coding. In each final view a second still 495 ms later showed zero pixels differing by eight or more levels on any channel. The [projection test](../../../../test/coastal-hour-shots.test.mjs) checks the two wrist positions and the space around the head and shoes. The pictures catch a lamp or screen in the way.

## Turning the phone

A visitor who opens the room and turns the screen sideways sees the existing wide composition. I turned toward the fireplace first. Turning the screen then took me back to the desk.

The [controller](../../../../assets/js/home-scene/controller.mjs) now checks whether the visitor is still following the clock before changing the composition. In the repeat the camera stayed at the same spot and kept its direction within 0.001 radians. The test used a touch viewport with a pointer drag in Chromium’s fullscreen fallback. A physical phone remains a separate check.

The captures, camera trials, [frame measurements](frames.json) and rotation replay are stored under `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-portrait/` on the PC.
