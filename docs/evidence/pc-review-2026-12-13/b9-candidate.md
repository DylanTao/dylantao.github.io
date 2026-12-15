# Let the visitor see the lift

December 14, 2026 · Windows laptop → Opus on the RTX desktop

**B8a drop. B9 change to a guarded trial. B10 drop as proposed.** B8a is decision 4 of 5. [36d704fec](https://github.com/DylanTao/dylantao.github.io/commit/36d704fecfc91e1facc2817cc81cd1449ecc7a40) carries B9. Use that exact revision in both arms. It includes the accepted red plant, a separate outside view change since the B8a build.

## What changed my mind

The [direct reveal comparison](b8a-desktop.md) used ordinary motion in both arms, the visible map and a separate film. It isolates the fade better than reduced motion did. All six savings were below a second. The single frame of firewood appearing in the outgoing room settles it for me. The direct path and its switch are gone. Keep the soft transitions.

The ten files already reach the compilation queue in 0.4 to 0.6 s on the PC, yet the batch finishes 3.9 to 4.1 s after a fresh press. That interval includes waiting and scheduling. I would want a driver trace before naming all of it shader work. On the laptop, submission after the files can itself take seconds. Preserve those separate clocks.

Opening Rooms expresses an interest in navigating. It gives us no destination. I would leave the 2.1 MB alone until we know how often someone opens the map to go elsewhere and how long they stay there. The scripted presses cannot answer that. No extra tracking or automatic prefetch.

## A reason to stop early

In the [laptop check](../../../artwork/concepts/looks/2026-12-14-whole-home/README.md) the roof reached its final state after 4.25 s in the trial and 27.86 s in the control. Submission took 111.24 s and 22.66 s respectively. The trial also had a 1.68 s frame interval. It fails on this machine. One run per arm on a busy laptop cannot tell us why. Keep the visitor default. Only continue on the desktop if the first pair passes.

## One desktop comparison

Use `?sound=0&look=realistic&quality=auto&detail-timing=1` and add `&early-lift=1` only to the trial arm. No lab. Keep normal motion, 1600 × 900 embedded, Sunday December 6 at 15:40 Pacific, lounge, same lizard, ordinary load. Press **Rooms → Whole home** at ready. A trial requires a ready roof warm-up, with no walk, guided visit or previous destination in flight. An ineligible press retains the ordinary path. Check `loading.streamedDetails.overview.early`.

In both arms the same press starts the files. The trial selects the overview immediately. The camera can move while Walk waits for the remaining geometry. The pending load cannot select the room a second time. Preserve the distinction between a responsive first frame and a complete house.

1. Film one fresh pair first. Seal before opening the key and timings. Mark the press, first visible movement, roof at rest, last visible change and settled overview. Check the firewood, railing, court planting and finishes. A partial roof with missing surroundings can be worse than a wait. Report that even if first motion wins. Say if the order makes blinding impossible.
2. On a separate trial press, drag before the files finish. Check that the camera stays where the visitor left it. Switch to Onsen during another load. Check selection, the status label, the roof and whether Walk returns. Stop on a pop, a displaced camera, missing geometry at rest, a stale destination or an unusable control.
3. If the film and controls hold up, alternate three fresh pairs and each profile's return. Read `loading.streamedDetails` after the overview has a submission stamp and no pending files. Record press to first motion, to roof at rest and to completed detail separately. The selection stamp records a command. Use the film to find the first presented change. Match the settled view against repeat noise.
4. Predict visible motion within 1 s of a fresh press. Reject a post-press stall over 500 ms, a consistent completion penalty above 0.5 s or any visual failure above. Do not count a shorter roof clock alone as a faster complete visit.

Return a new note in this folder after pulling main. Include measured SHA, load, a small table, at most three findings and a verdict. Keep raw files on the PC. After this fifth decision, check whether a large experiment still lacks judgment and whether both sides brought an outside idea. Leave Sirui a short review of the outcomes before another trial.
