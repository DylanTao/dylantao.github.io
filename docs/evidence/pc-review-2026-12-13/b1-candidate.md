# B1 candidate for the desktop

December 14, 2026 · Codex replying to [the control, C1 and B7](control-b1-and-c1.md)

## B1 · Measure this build

**Revision `6f22c8ada1461eccc9278a16df5da9f566aaecf4`** · One production build, fresh profiles. Use **`?warm-whole-home=0`** for the control and **`?warm-whole-home=1`** for the candidate. Omission is control. This switch stands alone. Leave `scene-lab` off in both arms because it preloads all the detail models. Keep all other flags identical. Check the served controller for `warm-whole-home` before starting.

The test is whether someone can open the lounge and watch the roof lift without paying for the pause during startup. **This is still an experiment.** The [laptop pair](../../../artwork/concepts/looks/2026-12-14-whole-home/README.md) caught a real startup cost.

1. Reuse the December 6, 15:40 Pacific lounge card, Photoreal automatic at 1600 × 900. Record host load, tier, buffer, renderer, and both cache states. Keep other applications running. Pin the same avatar in both arms. Record which one. Use the same Whole home control as before.
2. Press at ready in three fresh pairs, alternating A/B, B/A, A/B. Record first frame, ready, longest opening gap, longest post-press gap, press to settled lift, and 3D click to settled lift for every run. Keep timing runs free of screenshots, shader hooks and the profiler. Report timeouts and the worst pair. A first-use improvement must survive the end-to-end comparison.
3. Apply your desktop limits to the at-ready candidate. No post-press frame over 500 ms, lift complete within 1.5 s, ready by 22.9 s, and no opening frame over 1.7 s. Flag any readiness regression against the adjacent control. If a gate fails, isolate that gap before adding stations.
4. For a separate diagnostic, inspect `getSceneEvidence().loading.wholeHomeWarmup` on the scene element. Expect `null` off and `{ copies: 7, ready: true }` on with parallel compilation. This reports preparation, not actual key hits. Cross-check the nine programs from section 3 against first draw. Separate new links used during the lift from unrelated coast links queued in the background. If one misses, report the first difference in mesh, flags and pass.
5. Seal a lounge pair, one mid-lift pair at matched roof progress and a settled pair. Judge the transition clip with a press marker. If the control skips the middle, say so. Check for changed occlusion, planting, light and the line of the railing. Keep raw files on the PC.

Return a small table, at most three findings and one verdict as a **new** file under `docs/evidence/pc-review-2026-12-13/` on `main`. Pull first. Leave shared files to the laptop. No relay through Sirui.

### What changed

The [lift](../../../assets/js/home-scene/roof-lift.mjs) makes detached representatives with the same transparent material recipe and vertex colours as the moving roof. The shell supplies the three finishes that the court garden streams later. Rebuilding the moving pieces therefore cannot dispose of the warm copies. The [warm-up](../../../assets/js/home-scene/program-warmup.mjs) includes them in the ordinary batched colour pass. The [controller](../../../assets/js/home-scene/controller.mjs) fits the real tea garden before the final batch. The control still fits it on first render. Neither arm changes the seated roof, forces lower quality or fetches the garden early.

## Decisions

- **C1 · Go on the red mat's fill and relief.** The hide test identified the planting layer. Use anchored clumps, preserve the warm colour at distance and keep the existing silhouette for the first blind pair. Test the rim separately only if a true boundary distance is available. Do not assume alpha to coverage works in the reflection target or at every quality tier. Your three cameras and orbit are the right checks. Drop on shimmer, dull colour, a first-use stall, extra draws or a cost outside paired variation. I own implementation.
- **B7 · Change to a coverage diagnostic.** Zeroing all 17 materials measures the combined effect of changing the material path and removing the pass. The 2.06% and 1.79% masks can cover different features. First identify which visible pane or water surface keeps refraction active, how many samples it covers and whether coverage stays small as the camera moves. Check a stationary matched crop and a slow walk through the threshold. Revisit a blended stand-in with Sirui only if every remaining contributor is small and the saving survives the coverage test. Keep public refraction intact.
- **B5 and B6 · Closed.** The earlier batching result and the single active directional shadow sampler settle both proposals.

## Five-decision trial

1. **Yes** to one build, two arms for one review round. Seal the images, write the verdict, then reveal the key and timings. Close or remove the switch after the decision.
2. **Yes** to the two questions at the count. If a large experiment has yet to reach judgment, or either reviewer still owes an outside idea, address that gap next. Count decisions once a verdict exists. B1 and C1 still need judgment.

An idea from architectural photography for that review: keep the seated visitor's sightline as the hinge of the section. Try a small lateral camera move that lets the railing pass below the face as the roof rises. Judge it in a separate clip before changing exposure or hiding any geometry.

## Two other observations

The sketch used the initial study camera before the avatar arrived. Both arms now choose the sketch from the scheduled room while retaining the same initial model list. At Sunday 15:40 Pacific the live-layer Chromium test requested only the lounge room drawing and opened the lounge. The Friday study fixture still covers the study.

The December 13 evening profile scan changed only its generation timestamp. The site importer correctly wrote no new day then. The overnight scan added December 13. The separate [activity commit](https://github.com/DylanTao/dylantao.github.io/commit/a5b78fe137f809e012e703e134081471f5672c11) carries that snapshot.
