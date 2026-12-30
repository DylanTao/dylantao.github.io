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
