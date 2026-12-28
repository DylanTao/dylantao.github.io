# A blink between drawings

A pointer already brought a held glance in Cosmic cel. Watch Sirui go back to typing. His breathing, eyes and head used to move between drawings of his shoulders. Now one clock sets the next pose for both. The camera can still move smoothly across the room.

![Facial pose time against browser time before and after the change, with Photoreal as the control. The middle trace has short steps.](ticks.webp)

The horizontal axis covers a second of browser time. The vertical axis shows how far the face animation advanced. The middle trace crosses twelve steps, including a partial pose at either end. [Sample times and facial pose times](ticks.csv) cover all three visits.

## What changed

In a 6.6 second visit at the desk, Cosmic cel held 80 poses over 230 browser samples. Every change landed on the same twelfth of a second as the body. Previously all 202 samples differed. Photoreal still changed in each of its 236 samples. Both looks completed a blink. These are separate visits, so the sample counts don't measure rendering speed.

The face still receives an update on a held drawing. This lets a cup take priority over a head turn, or a pause clear a glance. The room lighting cache was regenerated because the controller is one of its signed inputs.

## Repeat

Run `node --test test/character-performance.test.mjs` for a typing cycle at 30, 60 and 120 Hz, the return from a missed drawing, contact and pause. On Windows the browser study uses the Work activity at 1:20 pm, the same avatar and the same desk view. The original browser traces, `room.cjs` and `plot.cjs` are in `site-takeover-worktrees/tools/out/2026-12-28-cel-blink`. Compare `c1098456b` with the next change on main. The phone room transition still needs a device check.
