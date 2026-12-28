# A curl at the waterline

December 28, 2026 · La Jolla · U1

Look at the thin line running out of the leaf in the middle row, on the left. The blade had enough room to grow up, but every vertex above a certain height stopped at the same plane. Seen edge on, part of the leaf disappeared.

![Three crops each from just below the wave, a little deeper and from the side. The original ends in a straight line. The second is thin. The third keeps a broad twist and a pointed tip.](blades.webp)

The three columns share the same view and the same instant in the swell.

1. **Stop each vertex.** A limit 29 cm below mean sea level turns whole sections into a flat sheet.
2. **Compress the blade.** The tip bends, but the broad part of the leaf all but disappears from the middle view.
3. **Bend the midrib.** Leave space for the wave along the blade and the roll of each edge. The tip continues to turn. This is the version in the scene.

[Count the flat sections](vertices.csv) on the sloping bed in `test/pacific-diving.test.mjs`. The full fixture had 1,161 triangles in the plane across 113 affected blades. The compact one had 442 across 56. Both alternatives bring those counts to zero within 0.01 mm. Only the last keeps the original roll. It moves 2,583 of 82,080 vertices in the full geometry and 981 of 23,040 in compact. All changes are vertical. Stem positions, blade attachments and triangle indices agree exactly. The model still draws the reef in six calls.

The three crops use the desktop camera 4.5 cm and 19 cm below the water at (−6, −37), then 1.2 m below at (−4, −41). The underwater clock is at 3.62 seconds. The geometry changes once when the reef is built. It does not chase the wave each frame. The compact count is a geometry test. A physical phone swim is still open.
