# Two ways out of the pools

I tested the beach walk before and after fitting the two stone rims. Both versions start with the same coast and lowered basin caps. The second also reshapes the rim, extends the water under the stone and lets the visitor's feet pass through the water surface to solid ground.

The lift opens onto a bend. I followed it to the nearer pool, then along the sand to the other pool and back, a walk of about 59 m. [All eight round trips in each version](steps.csv) finished without a blocked frame or a jump. The largest step over one frame fell from 27.5 to 26.1 cm. The longest change in trip length was 1.14 cm. Of 80 short detours near the rocks, 59 went straight out before and 60 after. All came back.

A direct approach to the western centre still stopped short at a rock. At the eastern centre foot height fell from -6.8874 to -6.8986 m. Both approaches allowed the walk back.

## Can I return to a saved position?

I sampled 1,257 points inside each original ellipse and another 704 per pool out to 1.25 times the radii to include the new lobes. I tried two ways of standing there.

- With a 60 cm search radius, all 1,822 western and 1,955 eastern placements I could save before the change could be restored afterwards. The largest sideways shift was 15.3 cm in the west and 10.8 cm in the east.
- With no sideways search and a vertical tolerance of 60 cm, the [counts](audit.json) show where there is room for the capsule at exactly the chosen point. The rim takes away some exact spots and makes room for others.

| Region              | Original stands | Same height | Lower | Higher | Lost | Gained |
| ------------------- | --------------: | ----------: | ----: | -----: | ---: | -----: |
| West ellipse        |             591 |         369 |   149 |      0 |   73 |      1 |
| East ellipse        |           1,084 |         378 |   643 |     50 |   13 |      0 |
| Around the west rim |             396 |         231 |   164 |      1 |    0 |     20 |
| Around the east rim |             519 |          82 |   322 |    114 |    1 |      0 |

At retained positions feet moved up at most 4.13 cm or down 7.63 cm. Starting the search from the old foot height at the 87 lost points found a stand within 21.6 cm sideways, at most 40.7 cm lower or 19.7 cm higher. Starting from the water height needed up to 34.2 cm sideways. At every tested exact or replacement stand I found solid geometry within 13.1 cm of the foot, checking both a downward ray and neighbouring ledges at the same height. The capsule radius is 24 cm.

## Getting clear

For each attempt the [probe](audit.mjs) tries up to sixteen bearings. To pass, the capsule must walk at least 25 cm and reach a supported spot beyond 1.8 times the original radii. I tested at 15 Hz running and 60 and 120 Hz walking. All 22,662 attempts from restored and newly placed positions found a way out. So did the 8,616 checks at exact points and lost locations, including forced old positions before and after 0.2 seconds of settling. These counts include repeat positions. One forced western position remained invalid while stationary but cleared on movement. Restore through the existing stand search.

The test uses the Walk collision field, lift gates and flight solver. Directed steps omit input easing, waves, buoyancy and moving animals. These are sampled results, with no guarantee about unsampled terrain.

## Repeat

From the site root in PowerShell, run the probe with the path to a module exporting `fitPoolRims`. Without an argument the probe looks in `north-cap.mjs`. The control field must be built after seating the caps and before fitting the rims.

```powershell
$env:OUT = Join-Path $env:TEMP ("rim-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $env:OUT
node artwork/concepts/coastal-home/2026-12-29-rock-rim/audit.mjs | Set-Content -Encoding ascii "$env:OUT/steps.csv"
```
