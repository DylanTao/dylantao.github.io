# Three breaks in the view

In the [first recording](../2026-12-25-stair-flash/README.md), the house put the walker in a library and a bathroom on the way down a single stair. Would a new shadow map alone account for the flash?

## Hold the eye still

At station 26, switching from outside to the upper library moved some shadow edges. Only 0.10% of pixels changed by more than 20 levels on average across their color channels. Mean brightness rose by 0.17 on a scale of 255. Switching between the two indoor room names at 41 and 47 made no visible difference. The much bigger change came **between** stations 41 and 42. The light meter lost its sample under the landing even while the room name stayed the same.

The stairs now belong to the arrival hall. They use the lounge as their home view. The meter eases out of daylight at the top, follows the incline and blends the last sheltered sample into the foyer. The visitor still steers. Looking straight ahead on the lower steps still shows the underside of the landing.

The left column is the earlier view in each pair. The right column uses the new meter. The rows show stations 20, 41, 42, 48 and 55 of the entrance route. Compare the middle two views of the same pale ceiling.

![The dark band on the underside of the landing becomes much darker on the next step in the old view. Its brightness holds in the new view.](stairs.png)

| Measure                                             |         Earlier |             Now |
| --------------------------------------------------- | --------------: | --------------: |
| Renderer exposure at 41 → 42                        |   1.875 → 1.050 |   1.890 → 1.890 |
| Mean brightness at 41 → 42                          | 143.34 → 108.13 | 143.86 → 144.00 |
| Largest change in target gain on the moving descent |          0.7913 |          0.1148 |
| Largest change in actual gain on the moving descent |          0.1211 |          0.0736 |

For the last two rows the recorder sent keys to the canvas and followed the walker's feet from world z 31 to 11. Both walks reached all 61 waypoints. The room changed once instead of three times. The largest adjacent brightness change dropped from 37.77 to 28.86. In the upper stretch alone it rose from 8.75 to 19.65. The walks have different headings and frame intervals. The 28 matched stations isolate the meter better. Switching to orbit and back at station 30 preserved the feet, yaw, pitch and arrival hall label.

## Walk through the glass doors

At both the lounge and the kitchen a gathered curtain could fill the view. Only the four movable doorway panels now fade close to the eye. They clear the nearest 30 cm and return to full density at 80 cm. The shadow and the rest of the cloth keep their detail.

![From the lounge the shore comes into view as the walker reaches the curtain. The last two rows show the kitchen crossing and the view beyond the glass.](curtains.png)

Fourteen positions per door, looking straight out. Rows 3 and 5 are the same depth at the two doors. In six more distant controls three pairs were identical. In the other three, 2, 22 and 15 of 256,000 pixels differed by one channel level at most.

## Turn in the study

The bookcase swings and the ladder rolls. A fixed collision map would leave a barrier in the old position. Two bounds follow them instead. The orbit shortens before the lens enters the wood, then lengthens again in clear space.

![The shelf across the first view and the thick obstruction at the left of the third view clear. The last row shows the same unobstructed composition in both columns.](orbit.png)

At each of 14 angles, 527 rays checked the space between the near plane and 40 cm from the eye. In the first row, 310 hit the bookcase and in the third row 112 hit the ladder. All 14 views now have zero such hits. Three clear controls kept their original camera distances. With reduced motion on, the view stayed clear when the ladder moved to both ends of its 3.6 m rail. The earlier report had no camera coordinates, so these are reproduced obstructions. We cannot identify that exact historical frame.

## Zoom toward the bath

The full orbit test found another way to lose the picture. The camera looks toward the steam. At one oblique angle a large inward wheel step ended inside the clearance margin, so the camera collapsed all the way onto the focus point. The projected focus was no longer finite. Zoom now searches between the requested distance and the previous clear one when the target is inside a solid volume.

![At the same oblique angle, the old zoom drops into the steam. On the right the screen and lantern stay in view. Facing the tub directly, both cameras can still zoom closer.](bath.png)

The first row is before zoom. In the second row the previous camera distance went from 2.08 m to zero. The new one holds at 2.08 m even after a second wheel event. Facing the bath in the third row, both versions reach 1.6 m. The steam, the starting view and the collision margins stay the same.

## Reproduce the comparisons

Run from the repository root with the site at port 8080. [Capture](capture.cjs) loads the seven earlier modules from local commit `f990dc498` for the left column. It fixes the clock to 1 pm Pacific, holds the resident in the same pose and reads the canvas at 640 × 400 from a 1440 × 900 browser. The study uses the orbit solver. The stair and curtain comparisons hold the eye and direction fixed across both columns. [Compare](compare.cjs) checks the pairs, records their measurements and assembles the sheets.

```powershell
$here = "artwork/concepts/coastal-home/2026-12-25-stair-light"
$out = ".jekyll-cache/visual-qa/stair-light"
foreach ($name in "control","level","metered","linen","reveal","orbit","clearance","steam","zoom") {
  node "$here/capture.cjs" $name
  if ($LASTEXITCODE) { throw $name }
}
node "$here/compare.cjs" control
node "$here/compare.cjs" level metered
node "$here/compare.cjs" linen reveal
node "$here/compare.cjs" orbit clearance
node "$here/compare.cjs" steam zoom
node bin/record_coastal_flashes.cjs "$out/walk-repeat" --base=http://127.0.0.1:8080 --w=1440 --h=900 --time=2026-10-23T13:00:00-07:00 --scenario=walkEntrance --seconds=42 --live
```

The full PNG sequences, walk traces, measurements and test logs stay on the Windows machine in `C:/dev/site-takeover-worktrees/tools/out/2026-12-25-stair-light/`.
