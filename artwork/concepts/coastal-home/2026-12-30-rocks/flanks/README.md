# Can the edges of a cormorant shelf wear down?

The western birds occupy separate rocks. Both eastern birds stand on the same rock. Each originally has 42 welded points and 80 triangles. The first two stones span two sandstone materials and share 20 and 15 edges respectively across those seams. Weld by position only after the shore seam repair. A nearby rock also occupies the western bounding box. Each of the three pieces has one triangle outside its main face range.

The second bird in the west has a toe just 2.93 mm inside the cap. The other clearances are 82.92, 48.92 and 127.13 mm. Keep all six flat points and the ten points on the next shoulder. Together these form the twenty faces per stone that a visitor can tap to walk on, with upward normal component at least 0.63.

## A small side cut

The candidate divides ten existing edges below the shoulder. Each pair of triangles lives within one material. Twenty additional triangles and ten points carry interpolated colour and unit normals. Every old position stays put. The first pass that split all thirty edges changed reachable heights, in part because Walk samples individual triangles. The retained cuts change forty lower column intervals, with no change to the first floor under a probe at y = -5 m. All 74,482 near-shore samples kept the same standing outcome. This check covers grounded placement, not swimming or jumps.

The change is subtle. Inspection projections at the west and close stations see depth change on the surface but no large outline change. The stronger outline difference occurs on the east rock. The visitor views should decide whether to keep the extra geometry.

## Reproduce

Run from the site root, setting `$dir` to the path of this folder. The last argument may also name a local module exporting the same candidate.

```powershell
node "$dir/survey.mjs"
node "$dir/walk-check.mjs" "$dir/worn.mjs"
node "$dir/depth-check.mjs" "$dir/worn.mjs"
```

- `rocks.json` lists the exact GLB ranges after the coast adjustments. Indices are zero-based within each primitive. The toe survey uses the six vertices of each actual web and the four standing yaws.
- `walk.json` covers both Walk fields, including every delivered house room, the coast, the hinterland and streamed details. At each near-shore sample it tries the existing floor height with no horizontal search and a 45 cm vertical tolerance.
- `depth.csv` is a geometric diagnostic. It projects only the two sandstone primitives with a CPU depth buffer at 1280 by 800, vertical field of view 55 degrees. The first five eyes come from the western Walk route. The last three are inspection positions. Each view aims 25 cm below its roost. A depth difference above 15 cm where ownership moved between the edited patch and other geometry is the outline proxy. This omits animals, water, lighting and browser rendering. It is not a pixel comparison of screenshots. The script also checks that every old attribute survives unchanged, each new normal has unit length, the altered triangles retain their oriented boundary and no new face becomes a Walk target.
