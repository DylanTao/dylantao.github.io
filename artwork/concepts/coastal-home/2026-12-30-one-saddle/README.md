# One saddle on the bike

From the rower at 4:43 pm, the low light caught sharp dark patches on the bicycle seat. The room already has a shaped leather saddle. The equipment pass had put a second ellipsoid through it. Removing that cushion kept the clamp and the native tapered seat. Both stations still look out over the ocean.

![The empty seat from the rower. The left view has jagged patches and the right keeps the leather clear.](saddle.webp)

The camera matches on both sides. Each crop shows the empty seat at twice its pixel size. The rider varied between visits and stays outside the crop. The trial with the original human rider and the final walk with the lizard both showed the bike in use. The contact and pedal tests include seated and standing riding, rowing, the tether and the lizard’s tail.

- The geometry test counted 67 added vertices breaking into or above the upper half of the saddle before the fix and zero after it.
- The visible equipment lost 224 triangles. The coarser lighting model lost 48. The regenerated field retains 736,563 triangles from 855,770 source triangles. The 750,000 ceiling belongs to the static light calculation. The bake also refreshed the lounge daylight table.
- [Image changes](results.csv) measure a drag followed by wheel zoom outside the controls. The camera turns first. The lens then narrows from 60° to 38.43° while the camera stays put.

## Compare

Run [coast.cjs](coast.cjs) against each local root preview at port 8080. Use one new capture folder per run. On the earlier build, set `$env:ORIGINAL = "1"` and save the run to `$env:TEMP/two-seats`. Clear that variable for the new build. Each run checks the corresponding equipment module version.

```powershell
$study = "artwork/concepts/coastal-home/2026-12-30-one-saddle"
node "$study/coast.cjs" "$env:TEMP/one-seat"
python "$study/compare.py" "$env:TEMP/two-seats" "$env:TEMP/one-seat" "$env:TEMP/seat-comparison"
node --test test/gym-cardio.test.mjs test/gym-equipment.test.mjs test/static-light-cache.test.mjs
```
