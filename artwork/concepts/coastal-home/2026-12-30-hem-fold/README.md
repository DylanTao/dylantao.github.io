# A shallower fold above the raised knees

Before the [longer pull](../2026-12-30-rowing-finish/README.md), this experiment tested a small rise in the lower edge of the rowing shirt. It uses the five delivered avatars and the current seat track, upper-body lean, wrist and finger poses. The candidate makes one change to the cloned garment before animation and transforms its surface normals with the inverse transpose of that change.

| Measure                                                         | Current fit | Raised front |
| --------------------------------------------------------------- | ----------: | -----------: |
| Mean crossing triangle pairs per pose at the front of the pants |      898.23 |       870.31 |
| Mean summed segment length per pose in mm                       |     2063.85 |      1989.37 |
| Crossing triangle pairs at the waistband                        |           0 |            0 |

The change lifts the front by 9 mm, or 17 mm on the lizard because the shorts start with more overlap. The curve fades through the sides and up the torso. The existing 17 sections at the front and back retained 12.08–40.44 mm of vertical overlap over 121 poses per figure. All 33 front sections including 8 cm farther out on each side kept at least 7.35 mm. An earlier, larger 18 mm lift near the sides opened 1–2 mm gaps at the outer sections, so that approach was discarded.

The longest relative edge stretch remained 1.46 compared with the original bind mesh. All 15 tests passed. This still leaves substantial intersections where the thighs meet the front of the shirt. These measurements count intersecting pairs of non-coplanar triangles and sum the lengths of their intersection segments. They do not indicate visible area or penetration depth.

![Two seated figures with the current shirt on the left and the raised front on the right](side.jpg)

The side seam curls up slightly on the green figure. In the second view, the line across the trousers barely moves. Both versions still cut a sharp corner where the chest meets the raised leg. Keep the current shirt. A useful next test would follow that edge through one whole stroke, measuring the area that shows through.

Run `node fixed-audit.mjs` and `node validate.mjs` in this folder to check the [contact counts](../2026-12-30-rowing-finish/contacts.csv) and [fit](../2026-12-30-rowing-finish/stretch.csv) on the final stroke. The two earlier tables here used the rig and motion from `24e14aefb9`. Each script accepts an optional output path for a fresh table. The [station views](../2026-12-30-ocean-row/README.md) use the same camera on each side.

## One full stroke

![Fifteen side views of the original fit through the pull and return](cycle.jpg)

On the narrow figure the corner stays visible as the seat slides back. It rounds out at the finish and comes back as the knees rise. There is no bare band above the waistband in these views. The knees still bend quite far at the finish. That observation led to the [rail and reach study](../2026-12-30-rowing-finish/README.md).

Set `SHORT_SLIDE=1`, `STROKE=1` and `FIGURE=rick-and-morty` when running the [station camera](../2026-12-30-ocean-row/poses.cjs) to sample the existing 2.5 second stroke every 0.2 seconds, plus the exact finish and return. The same camera stays in place for all fifteen views.
