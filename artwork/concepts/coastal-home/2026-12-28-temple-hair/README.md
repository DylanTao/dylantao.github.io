# Where the hair turns behind the ear

December 28, 2026 · [A1](../../../../docs/todo.md#what-the-audit-of-december-7-found) · local branch `codex/local-1228-hair` from `ef6c869a9`

## What were the rows above the glasses?

I could count them in the afternoon desk view. [The original sculpt](../../../../bin/coastal_hair.py) lays 24 thin ribbons over a continuous scalp. At this distance their edges looked like rows of black dots. The four other portraits use a different sculpt. Their eyebrows share the hair material.

![The same profile in wide and narrow windows. Left to right, the dotted rows above the ear, an intermediate change with a hard seam, then the smoother sweep into the long hair.](temples.webp)

## What changed?

In the middle pair I kept the scalp and both layers down to the collar. I left the ribbons out of the draw index. Photoreal gets the direction of the locks from the highlights instead. At a distance the fine variation fades. That still left a dark line where the side met the back.

On the right I let the light follow one curve across the join. A small fleck remains at the upper end. I kept the two hems at the collar. The glasses, bones, weights, vertex positions, skin finish and source models are unchanged.

## Checks

The [five delivered rigs](../../../../test/coastal-hair.test.mjs) went through the scene's Draco decoder. Lizard draws 16,368 hair triangles, down from 22,320. The model bounds were identical. The four other hair meshes kept their full index. The Photoreal highlight change applies to all five.

These are crops from Chromium at 1100 × 690 and 390 × 844 on the RTX 3080 Ti, with reduced motion and the La Jolla clock set to 4 pm on October 2. I dragged the view and zoomed with the keyboard after each pair. Both changed the image, with no page or console errors. The narrow window was a desktop check. The smaller index adds no draw call and tells us little about frame time on a phone.

The local `2026-12-28-temple-hair` archive keeps the full frames, captures from an additional trial on the collar alone, the visit and crop scripts, and the comparison of the final index, normals and shader source against the selected trial.
