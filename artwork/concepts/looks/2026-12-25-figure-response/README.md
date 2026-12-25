# How Sirui looks up from typing

The [baseline](before.png) gave exactly the same head, eye and eyelid values at five sampled moments in all seven looks. Could a visitor tell which world they were in by how Sirui acknowledged the pointer?

![Seven versions of the same glance over 2.9 seconds, with a steady body, camera, light and material.](after.png)

In the [first pass](first.png), Cosmic cel lifted his chin in much the same way as Thermal print. The second pass gives Cosmic cel a quick dip before he looks up. At 0.40 s his head pitches down 1.9 degrees. At 0.73 s it pitches up 3.2 degrees. Thermal print rises straight away and is still settling at 1.55 s.

- **Photoreal** keeps its previous response. All five sampled poses matched the baseline.
- **Field notes** tips toward the visitor, as if taking a closer look.
- **Silkscreen** turns in one level motion and holds there.
- **Graphite noir** lowers the chin, leaving more of the turn to the eyes.
- **Brushwork** lets the head follow the eyes in a slower arc.

The figure responds once to the existing invitation. A new look applies to the next glance. The cooldown, routine and camera stay as they were. The change concerns the eyes and head only. A sip or bite locks the head. Pausing or asking for reduced motion clears the gesture.

## What the frames show

The same delivered `sirui-ghibli.glb` in the same light, with the typing clip held at 0.7 s. The camera faces the model's eyes and the invitation is at normalized screen coordinates (0.75, 0.1). Only the additive performance runs, at 60 steps per second. This isolates the gesture from the page's colour treatment, moving camera and animation mixer. It does not establish visibility from every seat in the house or on a physical phone.

On `work/duh-1225`, [sample.cjs](sample.cjs) recorded the comparison on Chromium with ANGLE SwiftShader using the site's own GLTF loader and Draco decoder. It opens an isolated page on the local Docker preview. Raw head and eye angles are under `.jekyll-cache/visual-qa/figure-response/` in the worktree. The [unit tests](../../../../test/character-performance.test.mjs) check the seven responses, bounds, camera direction, contact poses, interruption and recovery.

```sh
node artwork/concepts/looks/2026-12-25-figure-response/sample.cjs before
node artwork/concepts/looks/2026-12-25-figure-response/sample.cjs after
node --test test/character-performance.test.mjs
```
