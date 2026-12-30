# A garden from the gate

At the entrance I can make out the line of green above the stair. Most of the individual leaves are behind the walls. The opening in the study roof gives a different view of the planting.

![The gate and first steps, full planting on the left and the lightest version on the right.](arrival.webp)

## Three ways to draw a leaf

The [previous drawing](../2026-12-29-roof-garden/README.md) places 21,301 blades, leaves and petals around the three windows. Each has a root, a bend and a tip. For the middle version I drew each as a kite, keeping the bend. For the lightest I used a single triangle, wider at its foot. Both keep the same tip, root centre and endpoint wind weights. The woody parts stay intact. All three clear the frames by 10 cm.

| New planting | Triangles | Changed pixels at gate | Changed pixels at stairs | Changed pixels above study | Changed pixels above gym |
| ------------ | --------: | ---------------------: | -----------------------: | -------------------------: | -----------------------: |
| Original     |    77,685 |                      0 |                        0 |                          0 |                        0 |
| Two faces    |    56,384 |                     67 |                      159 |                     16,490 |                   21,523 |
| One face     |    35,083 |                    136 |                      302 |                     27,738 |                   37,210 |

These are differences in the [visible leaf masks](visibility.csv) at 1440 by 1000. A pixel counts once if a camera ray strikes the new planting in one version and misses it in the other. The test treats visible architectural meshes, including glazing, as opaque. It ignores shadows, subpixel coverage and differences in leaf colour. The pictures use the materials of the architectural drawing. The two checks answer different questions.

![Above the study and gym. The wider roots in the right column change the silhouette and shadows of nearby grasses.](by-the-glass.webp)

## Where I would switch

From the stairs the lightest version saves 42,602 triangles and changes 302 pixels. Above the gym it changes over 37,000. I would use it for the approach and keep all three faces near the beds. The next question is whether a visitor would see the change while walking. The proposed roof, plants and windows remain in the drawing. The public model is unchanged.

## Repeat the comparison

The entry follows the entrance destination and the next view uses the walk recorded by [the entrance sequence](../2026-12-24-room-views/entrance.json). The other two views from the stairs turn toward each window. The high views repeat the earlier drawing. The scene is built in memory and the file is never saved.

```powershell
$study = "artwork/concepts/coastal-home/2026-12-29-sightlines"
$out = Join-Path $env:TEMP "garden-views"
New-Item -ItemType Directory -Force -Path $out | Out-Null
node "$study/../2026-12-29-evening-cedar/sun.mjs" "$out"
blender -b --factory-startup --disable-autoexec artwork/coastal-home/coastal-home.blend --python-exit-code 1 -P "$study/sight.py" -- "$out" --render
```

Omit `--render` for the visibility checks alone. Use `--quick` for a quarter-size grid.

## The first flight

A change of detail can be hidden by the stair itself. I checked [36 camera positions](passage.csv) down the first flights, including both ends of the approach above. They interpolate between the entrance, the recorded step and six of the [architectural views](../../../../bin/coastal_arrival_stair_hall.py). The field of view changes during the descent.

A first rule changed the planting as soon as the projected width of a 12 mm grass blade at the nearest corner of the planting bounds reached half a pixel. At sample 15, the two drawings still disagreed on 75 pixels. One sample later, at 27.14 m inland, the wall hid the planting entirely. Both versions stayed hidden through the rest of this sequence. The width estimate is left blank when a corner is behind the eye.

I moved the eye 40 cm to either side and 20 cm higher, looking directly at all the beds. In [both views](sides.csv) the same break held. For a stricter check I removed meshes with glass, railings, canopy panels or transparent materials from the blockers and repeated the [descent](clear-passage.csv) and [side views](clear-sides.csv). At sample 15 the two versions differed on 103 pixels from the centre and 151 and 145 from the sides. From sample 16 they agree. The side views continue to point at the beds. Without the walls, over 5,700 rays in each side view would reach the planting at 16.

For this passage I would keep the lighter planting until the wall hides it for two consecutive samples, then switch at 17. I would also check a return uphill before using the rule on a free walk. The numbers describe camera positions, not elapsed time. The drawings do not simulate wind, plant shadows or the cost of testing visibility on a phone.

Run the Blender command above in separate output folders with `--passage` and `--passage --clear` in place of `--render`. Both write `passage.csv` and `sides.csv`. The latter pair is stored with a `clear-` prefix.
