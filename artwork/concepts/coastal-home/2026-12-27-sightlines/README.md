# Hands on the keys

December 27, 2026 · 3D-A, 3D-F and U1

The clearest difference between [Thiago Costa’s Fragments](https://tcosta.com/fragments/) and the house is where I look first. In the [December reference walk](../../../../docs/design-reviews/2026-12-07/TCOSTA_STUDY.md), the pool of light moves with the traveller. Then a bright doorway pulls the eye across the bridge. At our desk I notice the white monitor lines first. At dinner I see the shade before the hand.

The house has something worth keeping. Look in at different hours and you catch a person doing something different. The first question for each view is whether I can tell what that person is doing.

## The desk

![The same typing pose before and after. The two wrists on the left narrow to points. The right pair keeps the palms on the keyboard and gives the wrists some thickness.](keys.webp)

One wrist in the original typing pose turned about 176° against the forearm. Halfway between the two, the skin almost folded onto the bone. [Kavan and colleagues](https://dcgi.fel.cvut.cz/home/zara/papers/KavanEtAll-TOG08.pdf) explain why blending transformed points loses volume under a large twist.

For this one pose I tried splitting the turn. [The mixer](../../../../assets/js/home-scene/character-performance.mjs) gives the forearm a quarter-turn and takes the same turn out of the hand. The line from the elbow to the wrist is the forearm’s local Y axis. Rotating around that line leaves the wrist in place. The opposite turn at the hand restores the palm’s orientation. Only four tracks of the typing clip change, once when the figure loads.

A larger turn helped the wrist at the expense of the elbow. In a sweep from 0° to 120° the best balance across the five figures came at 90°. At 120° one elbow retained only about 64% of its resting radius. At 90° the smallest median at any tested joint exceeded 72%. Some elbow volume is still lost.

The [regression](../../../../test/coastal-typing.test.mjs) checks each figure at 96 key times and 96 midpoints. It compares the full transform of each hand and every separately rigged finger. The radius measure is the median distance of shared skin vertices from their joint, each divided by its distance at rest. The simplest rig uses a row with a sixth of the weight on one side. The other four use the 40–60% band. This measures the local shape of the joint.

## The rooms

![The card and full-screen study above. Below, dinner and the empty study after dark. The top of the lamp is cropped at dinner and a dark window frame cuts through the foreground.](room.webp)

![At 390 pixels the study shows the back of the head, the kitchen lamp overlaps the portrait, and the library puts the visitor behind the sofa.](portrait.webp)

## The gate

![Across the top, the same entrance under afternoon and evening light. Below, two moments after choosing Main entrance and walking straight ahead. The near wall fills much of the last view.](gate.webp)

The last pair follows **Rooms → Main entrance → Walk**. The selected view keeps its own angle so a visitor who has turned to look somewhere can keep looking there. Holding forward from the untouched portrait carries the visitor toward the left wall. [Starting Walk directly](../2026-12-25-walking/README.md) already faces through the lower doorway. These are different journeys.

## The water

![A simulated touch screen before and after, then the return to the surface. The status below the thumb controls changes from Walking to Diving and Surfacing.](dive.webp)

At 58 cm under the surface the old line still said “Walking · Patio & coast”. The [walking controls](../../../../assets/js/home-scene/walk-controls.mjs) now distinguish wading, swimming, diving and surfacing. Going into orbit drops the movement label. Returning restores the dive and its zoom. Choosing Main entrance names the entrance while the visitor crosses the paving. The live region changes only when its caption changes during the walk.

## Ten changes in order

This is my ranking by visible benefit for the work involved. A small change reuses a pose, control or uniform already in the scene. Medium work needs camera or material trials across multiple rooms. Large work affects the building or the load sequence. The first two went into the local build together. [Through both doors](../2026-12-27-gate/README.md) follows the third change. [Beside the chair](../2026-12-27-portrait/README.md) covers the desk in the fourth. [By the handle](../2026-12-27-counter/README.md) follows the fourth comparison from the grinder to the seat. [Below the paper shade](../2026-12-27-meal/README.md) covers the fifth at lunch and dinner. [Three little programs](../2026-12-27-lines/README.md) covers the sixth and seventh. The study keeps its new screens and the shirt keeps its original finish. Three comparisons remain.

| Rank and picture                     | What I can see                                                                                                                                       | Technique, cost and how to judge it                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 · [Wrists](#the-desk)              | Both hands seem to come off the arms while typing.                                                                                                   | **Small.** Share the twist in the [typing tracks](../../../../assets/js/home-scene/character-performance.mjs). Check the elbows too. The same keys and the same hand transforms must survive.                                                                                                                                                              |
| 2 · [Travel](#the-water)             | The water covers the eyes but the label still says Walking. At the top of the cliff it says Patio.                                                   | **Small.** Drive the [existing live status](../../../../assets/js/home-scene/controller.mjs) from the locomotion state and position. Check a dive, orbit, return, ascent and dry arrival.                                                                                                                                                                  |
| 3 · [The first turn](#the-gate)      | The selected gate points left of the descent. The wall hides the next landing.                                                                       | **Small.** Compare a view down the rail with the [existing stair calculation](../2026-12-25-walking/README.md) for an untouched portrait. Keep any manual turn. Verify the door stays visible with forward held.                                                                                                                                           |
| 4 · [The object in hand](#the-rooms) | In portrait the hair hides most of the far hand. At breakfast the back can hide the grinder.                                                         | **Small.** Extend the [projected head check](../2026-12-25-light/README.md#seeing-the-face) to wrist and prop. Compare three camera bearings over approach, contact and release at 390 px. Keep the keyboard, eyes and seated feet in frame.                                                                                                               |
| 5 · [The lamp](#the-rooms)           | At dinner the cropped shade draws more attention than the chopsticks. In the empty nook it covers part of the framed picture.                        | **Medium.** Test two camera heights before changing the [measured lamp distribution](../2026-12-11-tea-lantern/README.md). Keep the pool of light on the table and separate the shade from the face, picture and plate.                                                                                                                                    |
| 6 · [The page of code](#the-rooms)   | The near screen reads as bright white stripes. The stripes are sharper than the glasses and fingers.                                                 | **Small.** Lower the emission of the [existing bars](../../../../bin/refresh_coastal_study_hardware.py) first. If they still flicker during an orbit, test a [mipmapped display](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices#use_mipmaps_for_any_texture_youll_see_in_3d) at card distance. Keep two distinct screens. |
| 7 · [Sleeve and lap](#the-desk)      | The shadowed sleeve merges with the torso. In the [fireplace view](../2026-12-25-light/faces.webp) the dark shirt also loses the bend above the lap. | **Medium.** Test the existing filtered weave in the roughness term, informed by the [Filament cloth model](https://google.github.io/filament/main/filament.html). Check shoulders in motion and the much brighter gym. Preserve the opaque shirt in the bath.                                                                                              |
| 8 · [Depth after dark](#the-gate)    | Against the night sky the eave, post and near rail run into one another. The lower lamp is visible only after getting close.                         | **Medium.** Compare a warmer stair return under the [existing lights](../../../../assets/js/home-scene/light-installations.mjs). Use Costa’s [foreground light and far landmark](https://tcosta.com/fragments/) as a test of readability. Keep the sky dark and the door visible from above.                                                               |
| 9 · [Cliff and paving](#the-gate)    | The ground beside the white paving looks soft even where the edges of the stones are sharp. From farther away some rocks read as simple facets.      | **Medium.** Compare [the native scrub trial](../2026-12-12-clifftop/README.md) with a grazing pan over the cliff. Isolate the existing [relief filter](../../../../assets/js/home-scene/realism.mjs) before adding triangles. Reject crawling pores or a lost bedding line.                                                                                |
| 10 · [The approach](#the-gate)       | Small plants behind the gate compete with the opening and the approach is much heavier to draw than the desk.                                        | **Large.** Group distant repeated details using [instancing](https://developer.nvidia.com/gpugems/gpugems3/part-i-geometry/chapter-2-animated-crowd-rendering) and test projected-size thresholds. Keep the tree outline, rail, glass and moving ocean. Time the approach and the return separately.                                                       |

## What the measurements cover

The [N22 comparison rules](../../../../docs/performance-notes.md#quality-floor-for-the-next-comparisons) apply to every row. A small change can still cost a shader compile. Repeat a still, move through the view, and separate the first frame, ready, first input, return visit and warm frame times.

The starting checkout was `1e45416c6`. Desktop frames use Chromium, Standard, 1440 × 900, pixel ratio 1, October 23 at 14:45 or 20:55 Pacific time. The narrow room views are at 390 × 844. At 14:45 the full-screen study reported 1,486 draws and the selected entrance 3,525. They show different scenes. This is a reason to measure the gate separately. It gives no estimate of how many calls can be removed.

For the typing comparison I fixed the same figure and used reduced motion. Both visits reported 1,491 draws and 2,955,162 triangles in the study. Two stills 460 ms apart on each side had zero pixels differing by at least eight levels in any colour channel. Across the edit 1,714 pixels crossed that threshold, all inside the crop above. This checks where the change was visible. It does not measure a speed gain.

The water sequence used a 390 × 884 touch emulation with the public controls and clock. The capture enabled the existing lab placement hook only to put the walker in the shallows. It then used forward input, Dive, orbit, return and Surface. The visible status and its DOM changes were checked. A real phone and spoken screen-reader output remain separate checks.

The comparison scripts and full captures stay in `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-sightlines/`. Reference frames remain in the separate private study. All five plates here show Sirui’s site.
