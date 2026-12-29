# A fold at the north end

December 28, 2026 | W2 and Y21 follow-up | PC, geometry at `92cf65f51`

[The light comparison](../2026-12-28-cliff-light/README.md) found two faces at the same depth. Looking back at the house from the north, I could see a striped triangle where the cliff met the adjoining land.

![Two native 320 by 292 pixel crops of the same corner of the cliff. Above, a black striped wedge. Below, the sandstone follows its own profile.](comparison.png)

I used the normal outside orbit limits at 2560 by 1440, June 21 at 7:30 pm, 38 degree vertical field of view and the usual focus on the house. The camera rose with the ground. Left, the eye settled at `[98, 0.719, -10]`. Some scenery was still loading in the second capture on that side. Right, the eye settled at `[112, -1.35, -18]` with 7,117,129 triangles in both views. Both pairs show the wedge disappear.

The [repair](../../../../assets/js/home-scene/north-cap.mjs) joins the 81 points along the cliff to two corners inland. The folded strip and its closing quad become one flat polygon with the original boundary. Only the indices of those 81 faces can change. The asset, vertex positions, colours and normals stay intact. The helper checks the decoded mesh, seam and winding first so it can step aside after a new export.

At the 63 positions where [the original rays](../2026-12-28-cliff-light/contacts.csv) met opposing surfaces, there are now zero hits at x = 76 m. They fell outside the actual outline. Moving the same samples 65 cm inland still gave one hit each. The [native test](../../../../test/coastal-north-cap.test.mjs) checks both sides of every outline segment at a distance of one centimetre, the boundary edges, winding and all unaffected indices.

[The capture](check.cjs) uses a private preview at port 4339 with the existing site on port 8080. Run it from the repository root with Node, once with the argument `before` and once without, on the NVIDIA PC. The script writes both visits under `.jekyll-cache`. The picture above takes the two crops centred at (1110, 1002) and (923, 806).
