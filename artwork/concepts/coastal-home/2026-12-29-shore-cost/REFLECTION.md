# Can the water see the character?

December 29, 2026 · [Camera sweep](README.md) · [Measurements](reflections.json)

**Keep the actor in the production reflection.** The room concealed the character in these afternoon views, but the timing result changed sign. Other poses and other rooms can place a character in clear sight of the water. No visibility rule follows from this sample.

![Source and omission pairs in the bay, across from the actor, near two windows and in the reflected-cliff control.](mirror-pairs.jpg)

## A visibility bound

The left column is the ordinary renderer. In the first four rows the right column skips actor draws only for the sea camera. Neither the main camera nor the sun pass changed draw or triangle counts within any captured pair. The lizard was inside. The last row tests the measurement itself by leaving the character alone and suppressing the reflected mainland instead.

| View                 | Reflection calls |  Reflection triangles | Full draw and sync, median ms |
| -------------------- | ---------------: | --------------------: | ----------------------------: |
| Bay                  |    1,396 → 1,386 | 1,631,217 → 1,524,741 |                   44.5 → 49.5 |
| Across from the room |        995 → 985 | 1,443,340 → 1,336,864 |                     42.5 → 41 |
| Gym window           |        241 → 241 |     696,532 → 696,532 |                       25 → 24 |
| Terrace glass        |        155 → 155 |     572,707 → 572,707 |                       23 → 24 |

In all four actor comparisons, every half-float RGB channel matched in the raw 384 × 384 mirror. Every channel also matched in the 960 × 600 final image. Both close views already skipped the character, so their timing differences give a sense of baseline noise. In the control, 82,020 mirror channels and 238,850 final-image channels changed. The largest difference in the final image was 94 steps out of 255.

This short test skips submissions inside the draw loop. It still pays for scene traversal and object preparation. Fixed light and reduced motion hold the frame still. Eight warmups precede ten timed samples per case in alternating pairs, followed by a separate image pair. Times include a synchronous pixel readback. Raw mirror comparisons cover color only. A reflected depth change could still affect a different wave or another angle.

## Repeat

Run `node artwork/concepts/coastal-home/2026-12-29-shore-cost/reflection.cjs mirror-test` from the checkout with the matching site at http://127.0.0.1:8080. The browser uses the same lab and GPU settings as the sweep, with the controller from this checkout passed through a local Playwright route. The site chooses the avatar on load. The JSON records the actual choice. The saved sweep and this trial can therefore use different meshes.

In `.jekyll-cache/visual-qa/shore-cost/mirror-test`, combine source and omission captures in that order with ImageMagick montage, using the names bay, water, window, terrace and check. The sheet uses two columns and 320 × 200 pixel thumbnails.
