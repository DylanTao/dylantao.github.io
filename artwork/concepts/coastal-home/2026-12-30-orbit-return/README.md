# Back to the same room

December 30, 2026 · B1

I asked to walk through the house. While the controls loaded, I turned the model a little and moved back to where I began. Lifting my finger took me to the living floor and cancelled the walk.

The [browser check](../../../../test/visual/desk-scene.spec.js) finds a real room under the pointer in Whole home. It holds the walking controls request, moves 32 CSS pixels to the right, returns, and releases. Before the change the phone layout lost the pending Walk. Afterward both a 390 px touch viewport and a 1440 px mouse viewport kept it. A fresh tap opened the intended room and superseded the pending Walk.

[The boundary check](bounds.cjs) runs the pointer listeners in isolation with simulated picking and motion. A drag stays a drag after crossing five CSS pixels. The actual release position determines whether a record was carried far enough to drop. The old handlers missed 18 of 33 inputs. The revised handlers passed all 33, including fractional movement, a skipped final move, a pan, and a flick with motion paused.

Run the following from the repository root. Pass a path to an older controller source to compare.

```sh
node artwork/concepts/coastal-home/2026-12-30-orbit-return/bounds.cjs
```

The browser checks use Chromium. Physical touch response and the return from a linked page still need a phone.

## Why the room light changed during this test

The input signature includes the controller. Rebuilding the light after the pointer change exposed a different result at probe 58 even with the same geometry. On ray 15 a bounce met two sandstone faces at exactly the same distance. One faces into the wall and absorbs the ray. The other lets the bounce out. The order the rooms arrived decided which face won the tie.

The offline bake already sorts triangles and their colours to identify the geometry. It now traces that same order. The [opposing faces test](../../../../test/lounge-solar.test.mjs) failed before and passes in both input orders. This makes a tie repeatable. The actual join between the two stones is unchanged.

Two fresh runs with `--refresh-lounge-solar` visited 736,563 triangles and traced 318,690 rays apiece. All 47,616 transport values and all 32,768 visibility moments agreed, as did the lounge table. Timings and the number of excluded meshes varied. Against the previous committed field, 24 values at the single probe changed by at most 0.000177. The visibility moments were unchanged.

Save the field after each bake, then run the [comparison](compare-bakes.mjs) from the checkout.

```powershell
node artwork/concepts/coastal-home/2026-12-30-orbit-return/compare-bakes.mjs first.json second.json
```
