# Walk from the garden to the fireplace

The first Walk starts outside the gate. The test was to hold W without steering. Could a visitor see the stairs, pass both doors and find the living room?

![Three pairs of visitor views. The left column drifts toward the wooden wall. The right column keeps the stair and lower opening ahead and ends with the hearth, pool and sea.](route.webp)

On the left is `0a4a323b0`. On the right is `work/walk-1225`. Each row follows the same sequence of key presses. Elapsed time between renders varies, so the feet can be on different treads. Both runs used the public controls at 1280 × 800 in Chromium on the local Docker site.

## What changed

The entrance portrait looks diagonally across the threshold. Holding W along that sightline put the visitor against the wall beside the lower door, at x = −1.35 m and z = 11.73 m. The room label had already switched to Living floor.

My choice was to keep that portrait for visitors who select Main entrance. The first Walk from orbit now puts the visitor 10.5 cm farther inside the width of the stair, looking through the lower doorway. The offset allows for the visitor’s radius and one nominal grid cell. The angle comes from the foyer’s position and height. Neither the walls nor the walking controls change. The right column ends inside the room at x = 0.17 m and z = 10.37 m.

## Checking the climb back

The [recorded inputs](walk.json) include the descent and an extra S press on the return. The visitor climbed 5.7 m back up the stair in that browser sample. The [native geometry test](../../../../test/walk-flight-native.test.mjs) covers the full round trip with constant forward and reverse speeds. It uses the delivered meshes and checks for ground contact, obstructions and arrival within 5 cm at both ends. Walking at 10 and 60 updates a second and running at 30 all passed. These are simulation rates. This check does not measure rendering speed.

Run from the repository root with the local site on port 8080. For the original descent, use the same inputs through `in-3` with the original walking module.

```powershell
$dir = "artwork/concepts/coastal-home/2026-12-25-walking"
node bin/lab_scene.cjs ".jekyll-cache/visual-qa/entrance" --base=http://127.0.0.1:8080/ --visitor --public --clock=2026-12-24T13:00:00-08:00 --live --live-paths=assets/js/home-scene,assets/models/home --w=1280 --h=800 --storage=sirui-scene-avatar=lizard "--actions=@$dir/walk.json"
node --test --test-concurrency=1 test/coastal-walk.test.mjs test/walk-flight-native.test.mjs
```

The original frames, logs and comparison are in `C:/dev/site-takeover-worktrees/tools/out/20261225-walking/` on the PC.
