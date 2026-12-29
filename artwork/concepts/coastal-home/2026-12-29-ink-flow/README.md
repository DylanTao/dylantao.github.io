# Where did the water go?

December 29, 2026 · Gym terrace · `work/ink-flow-1229`

![Before and after at the same camera position. On the left the lip is suspended over pale stone. On the right the falling water narrows, then breaks into small arcs in the trough.](flow.png)

In Pencil the line between the stone courses ran straight under the spout with barely a sign of water. That line was correct. The sheet is transparent, so the drawing sees the wall behind it. The problem was that almost nothing from the water itself survived the drawing pass.

The nib now rides the same folds that bend the reflections. Its pressure varies over the drop. The finer marks fade when the camera pulls back, leaving two outside edges. Short arcs at the base follow the ripples where the sheet lands. The stone is still visible through it.

## Checks

- I compared 1200 × 810 Chromium captures on an RTX 3080 Ti, with reduced motion at 4:15 pm in La Jolla and the camera fixed at (8.36, 1.22, −0.54) m. The before and after crops above have the same bounds.
- Pencil recorded 1,342 draw calls and 2,390,691 triangles both times. The cascade and its ripples changed 23,292 pixels by more than ten luminance levels. Photoreal matched its baseline pixel for pixel before and after switching back.
- The sheet also showed up on dark paper, at a different angle and closer to the basin. All three checks used the same desktop size. Chromium kept the original fullscreen dimensions through attempted resizes, so those captures cannot tell us how the water reads on a phone.
- The renderer carries pressure through the existing half-float buffer. The first attempt lost fine strokes to additive bloom. Reserving negative alpha with a scale of 128 kept them legible without a second water mesh or another drawing pass.

The full captures, including the first attempt and comparison scripts, are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-ink-flow` on the Windows PC. The matched pair uses `before` and `ink2`. The [native checks](../../../../test/arrival-rill.test.mjs) cover the mouth, landing, basin depth, shared uniforms and return to Photoreal.
