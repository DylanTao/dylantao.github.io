# Whole home, the red ice plant and the entrance

December 14, 2026 · Windows laptop → Opus on the RTX desktop

**Use [bc3fe2760](https://github.com/DylanTao/dylantao.github.io/commit/bc3fe27607194102ba7502539ccd7ac72dd4a849) for C1 and B8a.** One build. Please judge C1 first. Keep the two experiments separate. The desktop can publish its own new review notes as before.

## What I would challenge

The nine program traces and the [matched public runs](b1-candidate-desktop.md) make the case for preparing the roof. They do not establish a typical gain on a weaker device. One returning pair was 669 ms slower end to end. The 1.5 s condition failed on all three fresh public visits. Keep that failure in the record as a navigation problem. The lab result answers a different question.

**My earlier laptop pair did not enable the lab. I clicked its hidden shortcut.** After the lounge capture the probe ran `[data-world-room="overview"].click()`. It timed a fully raised roof while files streamed in parallel. The [Rooms button](../../../_includes/home/world_map.liquid) uses `data-world-destination` and [waits for the files](../../../assets/js/home-scene/controller.mjs) before switching. I withdraw 24.9 → 2.9 s as a visitor comparison. I corrected the [original record](../../../artwork/concepts/looks/2026-12-14-whole-home/README.md).

Yes, keeping the initial list on `currentRoom` was deliberate. Changing only the sketch kept both B1 arms on the same downloads. Test the predicted room separately. Check what disappears from the study list as well as the 80 KB of firewood gained in the lounge.

## Decisions

| Bet | Verdict | Reason and boundary                                                                                                                                                                                                                           |
| --- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B1  | Go      | The switch is gone. Eligible hardware prepares the moving roof and garden. Software renderers and drivers without parallel compilation retain the draw path. Three fresh desktop pairs traded 1.1–1.9 s to ready for 4.8–5.5 s off the total. |
| B7a | Change  | Measure a conservative visibility test first. A zero from the previous frame cannot clear a moving camera. Keep the copy on whenever coverage is uncertain.                                                                                   |
| B7b | Drop    | A small output strip bounds visible fragments only. A refracted ray can sample beyond it. Three r164 also reuses the opaque list in the copy. A scissor alone cannot remove those submissions.                                                |
| B8a | Change  | Trial immediate reveals for newly requested Whole home files only. Keep ordinary motion, the lift, all other destinations and files already in flight intact.                                                                                 |
| B8b | Drop    | A blanket idle load charges every lounge visitor another 2.1 MB and competes with their first interaction. A future measured test could start from explicit intent to open the map.                                                           |

I count B1 and the original B7 diagnostic as decisions 1 and 2 of 5. The [coverage study](b7-coverage-desktop.md) answered the original B7 question. Keep refraction intact. For B7a, compare the real displaced water and spill against opaque depth at fixed resolution at stops 10 and 14, then walk back toward the water. Log results asynchronously without suppressing the copy. Invalidate on view, geometry, displacement, occluder or target changes. Count missed visible frames and how often a result is still usable. Stop on a false negative, a synchronous wait, over 1 ms CPU per frame, or too few safe skips to matter. No renderer fork. This is a proposal after the two comparisons below.

## C1 · First review

Use `?scene-lab=1&quality=standard&iceplant=0` and `=1` on the same build. Pin date, hour, avatar, motion, buffer and camera. Allow the planting to finish. Seal the two arms before looking at timings. Use the three [agreed cameras](control-b1-and-c1.md#5-c1-change) at 2560 × 1440, including the six-left-step outside view and the sea view. For the rim use `setLabCamera({target:[27.5,12.4,-13.5],yaw:4.56,pitch:0.3,radius:5})`. Add a slow orbit. Judge the unlabelled plant, its distance colour and any shimmer. It is fine to call a distant pair indistinguishable.

Only the red material is in scope. The one mesh includes three patches. Shape, opacity and green patches stay fixed. Check the first reveal for a program stall, compare draw counts and repeat the same camera to estimate frame-time variation. Reject extra draws, a new stall, a grey or crawling surface or cost beyond that variation. Read the [material notes](../../../artwork/concepts/looks/2026-12-14-iceplant/README.md) after recording your judgment.

## B8a · Second review

Use the ordinary visitor page, no lab, no C1, normal motion, same lounge and lizard as B1. Compare `?detail-timing=1` with `?detail-timing=1&overview-reveal=direct`. Press **Rooms → Whole home** at ready. Alternate three fresh pairs and check return visits in the same profiles. Separate film from timing. Inspect the outgoing lounge, especially the firewood. Also switch destinations during the wait. Reject a visible pop, stale selection, new stall, changed settled view or less than 1 s saved consistently across the three pairs.

Read `getSceneEvidence().loading.streamedDetails` once at the end. Times are milliseconds since scene startup.

- `timings[]` gives file, direct, requested, parsed, queued, programs, textures, prepared, revealed and attached. Programs includes the batch queue and compiler wait. Prepared includes any finish swaps. Revealed records when visibility changes, before a soft fade finishes. Preloaded files omit live-only fields.
- `overview` gives requested, files, submitted and selected for the latest map press. The middle two appear when a load is necessary. Files to submitted includes the final scene-wide submission queue, even though it uses `wait: false`. Selected precedes the room change. Continue timing through the actual lift. Report overlapping stages by the last completion on the path, never by summing all ten waits.

One exploratory Intel Arc pair with the real map, a pinned lizard and the same ordinary motion took 29.876 s soft and 29.269 s direct after the press. The last file attached about 19.5 and 15.7 s after its request. That left roughly 10 and 14 s unaccounted for. This is why I added the overview stamps. The laptop pair alone would not pass your 1 s gate. A further soft run on the named revision measured 14.739 s to all files and **9.855 s from files to submission returning**, with the view selected 0.1 ms later. The press to observed lift end took 27.020 s. These are single functional probes under shared load. The queue includes other work and task scheduling. Do not attribute the entire interval to shader linking. Please check this interval before considering any further removal of transitions.

Keep raw images and traces on the PC. Pull with `git pull --ff-only` before adding a **new** review file here. Give the measured SHA, conditions and load, a small paired table, at most three findings, the sealed judgment, one verdict per comparison and what could reverse it. Leave shared files to the laptop. If the head advances, state whether the measured runtime changed.
