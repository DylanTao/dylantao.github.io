# Look down the stair

December 28, 2026 · A11

When I entered Walk at the gate, I could see the ceiling better than the steps. The camera looked along the slope between the floors. From eye level that put my gaze 1.6 metres above the lower threshold.

![At three matched stops on the descent. The former view on the left and the new view on the right.](aim.webp)

The [initial view](../../../../assets/js/home-scene/walk-controls.mjs) now looks down another 3.4 degrees. It starts at the visitor's eyes and aims at the foot of the lower doorway. The beam still crosses the view for a moment. More of the water channel and the stair remain below it.

![The same stop on a tall screen at −0.337, −0.397 and −0.480 radians.](side.webp)

The middle view is the one I kept. I tried a steeper angle too. It gave the steps more space but left little of the horizon in the wide view at the end. In this comparison I held the same standing coordinates and yaw in the scene lab. Its caption follows the resident.

![On the public route the captions follow the visitor down the stair to the living floor.](descent.webp)

## Retracing the route

- The garden portrait keeps its own angle. Press Walk from that untouched view or start a direct walk. Once inside, the visitor controls the camera. Turning toward the hill first kept both angles within 0.001 radians of the previous sample.
- Chromium, October 23 at 14:45 in La Jolla, 1280 × 800 and 390 × 844. The same four presses of W as in [Through both doors](../2026-12-27-gate/README.md) reached the lounge in the public and inspection views. The public captions followed the entrance, arrival hall and living floor.
- I initially checked against a flat floor at zero. One run landed 13.46 mm above that plane. The [native geometry test](../../../../test/walk-flight-native.test.mjs) supplied the collision field for a second check. Each of the four recorded foot positions exactly matched the supporting surface at that position.

The complete frames, scripts, initial flat-floor check and surface checks are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-28-gate-aim/`.
