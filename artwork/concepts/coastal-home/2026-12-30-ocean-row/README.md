# Hands over the knees

This records the first change to the pull. The [next pass](../2026-12-30-rowing-finish/README.md) keeps the catch and lengthens the finish.

The first column shows the old catch. The elbows disappeared into the trousers, and the fingers missed the rubber. The middle shows the same two views with a shorter slide, less forward lean and a handle that comes down as the knees open. The last column shows a finish above a third figure at the catch.

![The original and revised front and side views, plus the end of the stroke and a third fit](handle.jpg)

The geometry of the machine stayed fixed in this study. The seat runs 34 cm. At the start the grip sits 73 cm above the base. It drops 7 cm as the legs open. The hands turn over the grip. One figure has separate joints in the fingers. The other four rest the palms on the handle with the fingers in their original shape. The wrist bend at the finish still shows.

## What we checked

- Through 121 poses on each of five figures, the closest measured separation of arms and clothed knees was at least 7.2 mm. The fingers and palms were checked against the actual flat faces of both rubber grips, including their ends. Three extra instants check the turn and return. Both hands release on leaving the machine.
- The [cloth check](crossings.csv) compares both shirts on this stroke. On average, fitting the shirt reduced intersecting pairs of shirt and trouser triangles from 1,255 to 898 per pose and eliminated intersections at the waist. The count at the front away from the waist went up 11%. Relative to the fitted shirt on the [longer slide](../2026-12-30-rowing-seam/README.md), total intersections went up 20%. The count measures intersecting faces, not visible area. Check the fabric over the raised thighs next.

Run `node --test test/rowing-waist.test.mjs test/rowing-clearance.test.mjs test/rowing-grip.test.mjs` and `node artwork/concepts/coastal-home/2026-12-30-rowing-seam/crossings.mjs` from the root. With the site on port 8080, run `node artwork/concepts/coastal-home/2026-12-30-ocean-row/poses.cjs <new-directory>` to take the close views. The script fixes the sun and drive fraction. Set `FIGURE` to `ghibli`, `lizard` or `rick-and-morty`. Set `SHORT_SLIDE=1` for the shorter slide shown above. Set `OLD=1` for the station and rig from `bff2e80cc3`.
