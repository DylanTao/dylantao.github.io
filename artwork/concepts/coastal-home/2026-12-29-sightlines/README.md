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
