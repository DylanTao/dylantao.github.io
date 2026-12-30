# Light over shallow sand

The larger pool used to turn a single shade of blue at noon. Once I could see the water, I wanted to see what it covered.

![The larger pool on the left and the smaller one on the right, in low afternoon light and at noon](pools.png)

[Earlier views from the same cameras](../2026-12-29-glass-wgsl/fresh/pools.png) show a straight line across the sand. I kept the slope in place. The clear edge now follows the gap between the water and the first surface beneath it.

## What I kept

I measured the exported sand and both kinds of sandstone on a 64 by 64 grid in each basin. Where a rock hangs above the water, the first surface underneath can be a second piece of rock. Where the sand comes out of the water, the depth goes to zero. A thin layer reaches its full tint at 31 mm. The two [maps](../../../../assets/js/home-scene/pool-bed.mjs) share 8 KiB of texture memory. They describe the tint near the edge. The swimming model has its own seabed.

In the realistic view eight short waves change the surface normal. Their highlights soften with distance. I used the scene clock so they stop with the rest of the water. I kept the original draw and blended it over the bottom. The tint and the reflection approximate a shallow surface. They leave out refraction. The inner stone rim still looks angular at close range.

## Two misses

![An early test with beads of light in evenly spaced rows](brightness.png)

Two crossing waves made a string of beads. The next version broke up the crests, but treating exposed sand like an overhanging rock let the colour of the deeper water show through in a narrow line.

![A dark line on the dry side of the larger pool](line.png)

## What changed on screen

I held the camera still and hid the water to isolate the pixels it affected. I then brought it back and stepped the water clock. A change counts when one of the three colour channels moves more than two levels out of 255.

| Light     | Pool    | Water pixels | Changed after 350 ms | Changed with time held |
| --------- | ------- | -----------: | -------------------: | ---------------------: |
| Afternoon | Larger  |       40,547 |               26,321 |                      0 |
| Afternoon | Smaller |        6,280 |                3,962 |                      0 |
| Noon      | Larger  |       39,450 |               26,624 |                      0 |
| Noon      | Smaller |        6,210 |                4,482 |                      0 |

The [browser run](live.json) used one fresh Chromium session for each light. In the [larger pool at noon](interior.json), the middle 80% of red values went from a one-level spread to 65 levels. This includes the sand showing through. It measures the range of tones in the picture.

The [generator](../../../../bin/bake_coastal_pools.mjs) runs offline. The scene reads just the result. The [largest first view](budget.csv) is 4,187,679 bytes after the new lighting bake. The hypothetical shirt player would leave just 75 bytes to spare. I kept it out.

## Repeat

Run from the repository root with the site on port 8080. After a coastal export, run `node bin/bake_coastal_pools.mjs` to update the depth maps. The [test](../../../../test/coastal-pools.test.mjs) checks freshness and casts independent rays through both surfaces.

```powershell
node --test test/coastal-pools.test.mjs
$study = "artwork/concepts/coastal-home/2026-12-29-glass-wgsl/fresh"
$env:OUT = Join-Path $env:TEMP ("pools-" + [guid]::NewGuid())
$env:NODE_PATH = (Resolve-Path node_modules).Path
$env:POOL_MOTION = "1"
node "$study/live.cjs" "$env:OUT"
node "$study/proof.cjs" "$env:OUT"
```
