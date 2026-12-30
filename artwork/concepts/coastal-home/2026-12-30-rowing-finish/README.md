# How far should the seat slide?

From the side, the legs were still bent when the hands reached the ribs. The upper row shows the 34 cm slide on the way out, at the finish, and on the return. The lower row shows the same times with a 45 cm slide. The machine and the feet stayed put.

![Side view of the shorter and longer pulls at 0.4, 0.95 and 1.6 seconds](stroke.jpg)

## Room on the rail

The [model](../../../../bin/coastal_gym_cardio.py) puts the centre of a 1.56 m running strip 24 cm behind the origin. Its back end is at −1.02 m. At the revised finish the seat centre is at −0.46 m and the back of the 14 cm steel carriage is at −0.53 m. The carriage has 49 cm of rail behind it. The limiting measurement was how far the feet could reach.

We [moved the hip and hand targets together](reach.mjs) at the end of the drive. The [five figures](angles.csv) share the same leg dimensions. Their left knees and foot targets gave the same results.

| Slide | Knee angle | Largest ankle miss |
| ----: | ---------: | -----------------: |
| 34 cm |     115.6° |               0 mm |
| 39 cm |     131.0° |               0 mm |
| 44 cm |     153.5° |               0 mm |
| 45 cm |     160.9° |               0 mm |
| 49 cm |     178.2° |            29.1 mm |

At 45 cm both knees retain a bend. The hands still meet the grips. Across the full stroke, the smallest measured separation between the arms and the trousers grew from 7.2 to 10.9 mm. [Waist contacts](crossings.csv) remain zero. The alternate [higher hem](../2026-12-30-hem-fold/README.md) still makes only a modest change in [thigh contact](contacts.csv). Keep the lower hem. The wrists on the figures with rigid hands still bend sharply at the finish.

## Repeat the check

Run `node artwork/concepts/coastal-home/2026-12-30-rowing-finish/reach.mjs` and `node --test test/rowing-clearance.test.mjs test/rowing-grip.test.mjs test/rowing-waist.test.mjs`. The [contact audit](../2026-12-30-rowing-seam/crossings.mjs) checks the current stroke. Run the [station capture](../2026-12-30-ocean-row/poses.cjs) with the site on port 8080, `STROKE=1` and `FIGURE=rick-and-morty`. Set `SHORT_SLIDE=1` for the upper row and leave it unset for the lower one. Compare frames 02, 05 and 09.
