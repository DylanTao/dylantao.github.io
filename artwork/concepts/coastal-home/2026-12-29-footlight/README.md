# What a hidden leaf can still change

In the [walk back to the gate](../2026-12-29-uphill/README.md), the stair wall hides the proposed roof garden. Could a shadow still jump across the stone when a bent leaf becomes one triangle?

I would switch to full leaves at station 17 on the way down, and back to the simpler leaves at 16½ on the way up. Across 243 comparisons on this stretch of stair, neither leaf drawing changed a visible patch of direct sun. Of the rays from the stair views toward the sun, 376,976 crossed the planting. Another solid already blocked every one. Above the study I would keep the full leaves.

| View        | Sun and camera comparisons | Different leaf shadows with other shadows removed | Different shadows in the scene |
| ----------- | -------------------------: | ------------------------------------------------: | -----------------------------: |
| 17          |                         81 |                                            10,261 |                              0 |
| 16½         |                         81 |                                             9,210 |                              0 |
| 16          |                         81 |                                             8,648 |                              0 |
| Above study |                         36 |                                           103,663 |                         51,912 |

Each number in the last two columns counts surface samples across repeated views and hours. They describe direct sunlight sampled at pixel centres. They cannot predict how many pixels would look different in a finished frame.

## Above the study

With the sun at 07:00 on June 21, the simpler leaves changed the shade at 4,160 of 320,730 surface samples in the breezy 720 by 500 view. I excluded any pixel where a plant itself stood in front of the surface in either drawing. The [measurements](shadow.csv) show a difference in 32 of 36 views over the study. At 16:30 in December, other objects blocked every one of the rays that reached the planting. Comparing the full leaves with themselves at the June afternoon angle gave zero changes.

## On the stair

I used the same raised eye at 17, 16½ and 16. Each stop has three views across the stair at 360 by 250, one centred view at 720 by 500 and a 1440 by 1000 check in the breeze. At the two smaller sizes I repeated each view in still air. The offset views are 40 cm either side of centre. I sampled nine sun directions at the June and December solstices, including a low sun at 2.22° and a high sun at 80.39°. I kept the wind independent of the hour. The moving leaves use the 15:00 wind at 13.2, 13.45 and 13.7 seconds into the sample. These three frames match the earlier walk vertex for vertex.

The [ray test](shadow.py) starts at the nearest visible solid surface, on its camera-facing side. Where that surface faces the sun, it traces a second ray to each version of the planting. A difference matters only when the sun would otherwise reach the surface. The column `delta_without_static` ignores other shadows while keeping the same receiving surface. The column `changed` includes them. To check for a ray striking its own surface, `delta_skip_5mm` moves the start of the ray testing the other objects from 0.5 to 5 mm toward the sun. All three stair counts stayed at zero. The total above the study changed by 16 samples.

These rays use the [proposed garden](../2026-12-29-roof-garden/README.md) in Blender. They leave out meshes that might carry glass, take each leaf as opaque and trace one ray toward the centre of the sun. The test does not measure soft shadows, indirect light, reflections, shadow maps or drawing time in the browser. The public house and the source model are unchanged.

## Repeat

Run from the repository root with Node and Blender 4.5.9. Use a fresh output folder. The script rebuilds the wind samples and writes `shadow.csv` there.

```powershell
$study = "artwork/concepts/coastal-home/2026-12-29-footlight"
$out = Join-Path $env:TEMP "garden-shadow"
New-Item -ItemType Directory -Force -Path $out | Out-Null
node "$study/../2026-12-29-evening-cedar/sun.mjs" "$out"
blender -b --factory-startup --disable-autoexec -t 3 artwork/coastal-home/coastal-home.blend --python-exit-code 1 -P "$study/shadow.py" -- "$out"
```
