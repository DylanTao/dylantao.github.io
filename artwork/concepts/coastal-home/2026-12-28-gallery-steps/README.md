# Which room is the ninth step in?

## The question · December 28

The plan shows a stair from the patio to the supper gallery, above the listening room. Would a visitor following the map know where they were all the way up?

## At the turn

| Before                                                         | After                                                                                                  |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| ![Halfway up, the caption calls this the bedroom](before.webp) | ![Same camera and hour with the supper gallery selected and the palm still on the skyline](after.webp) |
| ![Facing up the steps](climb.webp)                             | ![Facing down the same flight](top.webp)                                                               |

![Under the table the caption still says Speakeasy](below.webp)

## Decision

At 1.53 m the walk crossed the old coast cutoff and found the bedroom. At the top, even when the caption was right, the room driving the lights could be the bedroom bathroom. Use the stair dimensions from the model builder. The map, caption and room now follow the same flight and upper floor, including a jump. Sharing the study’s room changes which lights come on. An early version lost the palm because the coast had never loaded on a direct visit. Keep the planting visible from the open gallery.

The collision test walked both directions over all 18 treads. In the final Chromium replay the gallery stayed selected in 28 samples on the way up and 11 during a jump. Coming down it gave way to the patio once. A separate placement in the room below still selected the Speakeasy. One earlier Walk request timed out. The keyboard replay, a separate button test on the compiled page and the final walk all entered successfully. We could not isolate that timeout.

## Reproduction

Local main following `1557e8248`. Full frames, placement scripts, skipped captures and logs are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-28-gallery-steps/`. The scratch harness enabled precise placement on the visitor page, then used the normal movement keys. The public controls have no additional placement option.
