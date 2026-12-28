# The house had not arrived yet

December 28, 2026 · W2 and Y15

The coast can finish downloading while the browser is still waiting for the house. I stopped the graphics context at that point. The page still showed the sketch and “Opening the little home.” The listener for a lost context would have arrived with the room controls, after the event had already passed.

The listener now starts with the renderer. The same interruption leads back to the portrait. The visitor can press Enter immediately to start a new visit.

![From left to right, the sketch at 16 percent, the return to the portrait with the 3D switch focused, a fresh bar at zero and the bedroom after recovery.](recovery.webp)

## What the four pictures check

1. The house request is on hold. The coast has advanced its own segment and the whole bar reads 16%.
2. Chromium loses the WebGL context on request. The canvas goes away. The switch keeps keyboard focus and the desk says “3D stopped. Try again.”
3. The second press starts with both downloads held. The bar is visible at zero. All five segments are clear.
4. Once both requests are released, the room opens on the lower tier. The bar reaches 100% and disappears. The canvas has 4,096 sampled colours and the browser recorded no errors.

These are crops of the same 1440 × 1000 desktop viewport on the RTX 3080 Ti with D3D11. The [browser test](../../../../test/visual/desk-scene.spec.js) calls `WEBGL_lose_context` while the shell is held. It waits for the coast to make progress instead of assuming a particular number of bytes per chunk. Before the repair, the desk still reported 3D after 15 seconds.

An old visit can no longer write new progress into the replacement bar. [The queue tests](../../../../test/coastal-roof-lift.test.mjs) interrupt the driver poll and a batch of materials separately. Both losing the context and leaving the scene stop the next poll, further submissions and the final screen pass. Existing materials and the rendering target are restored.

## The return to the lift

The [roof interruption](../2026-12-28-integrated-roof/recover.cjs) exposed a second issue on the Intel UHD 770. The music stayed on the same record but the visitor returned to a different avatar. The desk now carries the last successfully loaded avatar into a retry on that page. A refresh still gets a new arrival.

With the lift 31.75% of the way through its movement, the browser lost the context on request. The second visit used a new canvas, went from standard to low quality, kept the avatar and record and reached the whole house with all eleven details. No browser errors were recorded. The light cache was rebuilt for the new source signature. The lighting values were unchanged.

This checks recovery. It does not identify the cause of a spontaneous driver loss or measure the speed of an actual phone. Full frames, timings and the comparison script are in the local `2026-12-28-gate-entry` archive.
