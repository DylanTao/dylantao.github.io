# One fern beside the tea tray

December 27, 2026 · W10 and the garden corner of W19

From the seat you could see a leaf coming through the apricot cushion. From the steps you could see why. The edge of the deck ran right through a clump of plants. The [November drawing](../2026-11-21/folded-eave-and-tea-garden.png) leaves a strip of gravel between the timber and one fern.

![The old garden at left and new one at right. The landing shows a clear seat corner. Looking across the tray, the leaves arch away from one another.](day.webp)

The first cut cleared the seat and left leaves inside the stairs. I moved the six leaves by the basin onto gravel, fitted five small moss patches along the wall and grew the fern from the pocket beside the stone. The second trial looked heavy from above. The last has nine fronds with narrower, folded leaflets. You can see the light wall through them.

![The landing at 7.15 pm, before and after. The warm edge of the deck and the stone by the cushion are visible on the right.](evening.webp)

## Sitting down and getting back up

At 390 px the right edge of the garden falls outside the view. The test here is whether the lantern, pot and two cups stay visible as the walking controls come up. These are Chromium touch emulations at 390 × 844, with reduced motion. A physical phone is still a separate check.

![The pot and two cups sit between the controls before and after tapping Walk here.](walk.webp)

## What changed in the file

- [The fit](../../../../bin/fit_coastal_tea_fern.py) starts from the Blender file at `5f5e45c61`. Four foliage meshes changed. The other 66 compressed primitive payloads in `room-kitchen.glb` match byte for byte. The room grew by 1,444 bytes. Garden geometry went from 4,280 triangles to 4,236 in the same 16 batches.
- [The mesh check](verify.py) counts pairs between those four meshes and every other mesh in the room and house. It found 21 intersecting pairs before, 14 after the first cut and zero in the installed file. It excludes contact among leaves. The lowest point of each of the twenty connected pieces sits 0.6 to 2.0 mm above the gravel. [The delivery test](../../../../test/coastal-overlap-delivered.test.mjs) checks the compressed model for clearance against the boards, seat, cushions, stairs and supports.
- I baked the four leaf finishes again and refreshed the static light field. The lounge solar table changed only in its geometry fingerprint. The cormorant support data changed only in its source hash. The camera, lamp, maple, shade and walk surfaces stayed in place. The wall and the folded eave remain open under W19.
- I traced the kitchen and outside loading drawings with each version of the room. The kitchen strokes matched exactly. The outside trace went from 3,654 strokes to 3,653. At phone size I could see no change to the outline of the house. I kept the existing artwork. The cached library pass produced just 62 strokes, below the drawing test’s minimum, so it still needs a separate capture before a full redraw.

## The first step

December 27, 2026 · 3D-F

At the onsen, Walk here placed a visitor close enough to look into the bath. Holding W could stop them at the rim almost immediately. The same problem turned up in the study, kitchen and bathrooms.

![On the left, the old Walk view and the end of the step below it. On the right, the new view leaves more of the wooden ledge visible before the step.](onsen.webp)

The [walk controller](../../../../assets/js/home-scene/walk-controls.mjs) tries one body width toward the point the visitor was looking at. If something is in the way, it tries backing up on the same floor. It checks the new position and tries the step again. The test runs once when placing the visitor. It leaves the rest of the walk to them. If no candidate has room for a step, the first supported position still works. Saved poses and hand-placed landings keep their positions.

[The delivered geometry test](../../../../test/coastal-walk-native.test.mjs) starts at the default angle and sixteen bearings in each of eight rooms. It checks where the visitor ends up after sixteen 3 cm increments. Of 136 attempts, 50 used to fall short of 90% of a 48 cm step. The shortest covered 1 cm. Now all 136 finish within 10% of the requested distance. The shortest covers 43.8 cm. These are fixed samples of the room geometry. They exclude moving people and the separate routes through the fixed landings.

To repeat the pictures, use `node "$j/visit.cjs" bath 1440 onsen`. In Chromium the same 480 ms press moved the visitor 32 cm before and 52 cm after the change. Key duration depends on rendering time, so the measured distance check uses the fixed increments above.

## Repeating the comparison

From the repo root with Blender 4.5.9, run the fit script on the pinned source with `-- <new directory>`. Copy its `fit.blend` to a new working file. Run `bin/bake_coastal_light.py` on that copy with `--prefixes=kitchen_garden__interior Asplenium,kitchen_garden__interior Strelitzia,kitchen_garden__interior Epipremnum,kitchen_garden__dark sage leaf`. Export with `bin/optimize_coastal_exports.py` using `--only=room-kitchen --active-geology-ao` and separate output, custody and report paths. Install the reviewed pair and rebuild the support and lighting data with `bin/build_coastal_perch_support.py` and `node bin/bake_coastal_static_light.cjs --refresh-lounge-solar`.

For the checks below, serve the local site on port 8080. Use `-- --baseline` after the Blender command to count intersections on the starting file. The June views use fixed cameras. The evening captures use the public Rooms menu. Set `PACK` to the old room file to repeat the earlier evening view.

```powershell
$j = 'artwork/concepts/coastal-home/2026-12-27-maple'
$env:OUT = '.jekyll-cache/visual-qa/maple'
blender --background artwork/coastal-home/coastal-home.blend --python-exit-code 1 --python "$j/verify.py"
node "$j/visit.cjs" evening 1440
node "$j/visit.cjs" evening 390
node bin/lab_scene.cjs "$env:OUT/june" --base=http://127.0.0.1:8080/ --w=1440 --h=900 --clock=2026-06-21T15:00:00-07:00 --live --live-paths=assets/js/home-scene,assets/models/home "--actions=@$j/views.json"
node --test test/coastal-overlap-delivered.test.mjs test/coastal-garden-refuge.test.mjs test/coastal-walk-native.test.mjs
```
