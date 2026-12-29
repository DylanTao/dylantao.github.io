# Over the water

From the steps into the pool I could see the whole length of the water. I pulled the camera back to see the garden too. The picture went black.

![Three rows show the high brow, the cedar boxes and the low wing. The first column is the arrival. The second is an unguarded high angle. The third is the same angle after the camera moves closer.](arms.webp)

I had put the camera inside the cliff. At 70 degrees above the water, the eight metre view reaches the stone in the first drawing. The camera can keep the pool in sight by moving forward 1.70 m. Under the low wing it has to come almost four metres closer. I prefer the high brow. I see both the water and the garden when I arrive, and the view stays wide as I turn.

## The six posts

![At left a narrow bronze upright crosses the middle of the view. At right the camera has moved past it and the pool fills the frame.](post.webp)

Eight angles slipped past the [camera check](../../../../assets/js/home-scene/camera.mjs). Each sightline crossed one of the bronze posts between the [five panes above the doors](../2026-12-29-sofa/README.md#above-the-doors). The uprights are 60 mm wide. The camera grid uses 120 mm cells. It lets slender details pass so a twig need not change the view. I gave each upright its own solid box in the study. All eight sightlines cleared.

| Roof        | Lines crossing the proposed structure within 6 m | Within 8 m | Still crossing after the camera moved | With solid posts |
| ----------- | -----------------------------------------------: | ---------: | ------------------------------------: | ---------------: |
| High brow   |                                                2 |        974 |                                     8 |                0 |
| Cedar boxes |                                              308 |        602 |                                     0 |                0 |
| Low wing    |                                            3,008 |      3,415 |                                     0 |                0 |

Each row covers 360 directions at each of 15 pitches from 15° through 85°. The first two counts are distances along the same rays. In the last two columns the camera starts at eight metres. Only the high brow needs the six additional boxes. The [counts by pitch](rays.csv) include the number of times the camera moved in, including when a nearby edge was just outside the center of the picture.

## Getting to the pool

I swept a 480 mm wide box along the six segments of the resident’s route from the lounge to the steps. I allowed 50 mm for the threshold and tested up to 1.75 m. With the high brow and both sliding doors parked, the route clears the proposed additions. The cedar alternative puts a seat, a pier and two window frames across that route. The wing has a 60 mm sill. I would keep the seats in the study and bedroom, inside the windows.

## Record

December 29 on the PC. These are design studies. The visitor still sees the original roof. The camera test isolates the overhead additions that start at least 2.5 m above the deck. It uses the site’s pool target, camera grid and arm calculation. Blender checks each center ray independently against the triangles. The rest of the house stays visible in the pictures. The test leaves out the terrain, room furniture and camera smoothing. Repeat with the assembled model before fitting a new roof.

Run from the repository root with Blender 4.5.9. [The first pass](camera.py) writes the proposed triangles. [The second](arm.mjs) measures the camera in the site’s coordinate system. The last checks those distances and renders both views. Add `--measure` after the output directory on the last line to skip the pictures.

```powershell
$study = "artwork/concepts/coastal-home/2026-12-29-pool-camera"
$out = ".jekyll-cache/visual-qa/pool-camera"
New-Item -ItemType Directory -Force -Path $out | Out-Null
node "$study/../2026-12-29-sofa/tracks.mjs" $out
blender -b --factory-startup --disable-autoexec artwork/coastal-home/coastal-home.blend --python-exit-code 1 -P "$study/camera.py" -- $out --prepare
node "$study/arm.mjs" $out
blender -b --factory-startup --disable-autoexec artwork/coastal-home/coastal-home.blend --python-exit-code 1 -P "$study/camera.py" -- $out
```

Full frames and the measurements from both passes are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-pool-camera/`.
