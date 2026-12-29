# Clear of the sliding seat

December 29, 2026 · `work/tail-row-1229` · [The gym from both ends](../2026-12-29-equipment/README.md)

![Left, the tail disappears through the near runner. Right, it follows the seat above the two rails and curls up at the tip.](row.webp)

The [first equipment check](../2026-12-29-equipment/README.md) measured wrists and ankles. A low view revealed that the tail passed through the rail. Its lowest point reached 28 mm below floor level. A small lift cleared the mat but still cut through the sliding seat. Now the tail lifts at the hip and the tip uncurls a little as he comes forward. Leaving the machine releases both joints.

The matched views show the catch at 4:15 pm Pacific in Photoreal. I used Chromium at 1200 × 810 on an RTX 3080 Ti. The camera, light, equipment and body pose stayed fixed. Only the two tail joints changed.

![A full stroke, from the catch and drive in the top row to the finish and recovery below.](stroke.webp)

The [native check](../../../../test/gym-equipment.test.mjs) follows all 416 tail vertices across 121 positions from one catch to the next. All 828 triangles clear the moving seat with a 5 mm margin. The handle, tether and fan move separately, so their clearances are checked at each step too. The lowest point of the tail is now 288 mm above the floor. These are samples of a 2.5 second stroke.

Run `node --test test/gym-equipment.test.mjs test/gym-cardio.test.mjs test/coastal-lift-rig.test.mjs test/coastal-lift-skin-fit.test.mjs`. Full frames, capture scripts and test output stay in `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-tail-row`.
