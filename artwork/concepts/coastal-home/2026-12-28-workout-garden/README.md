# A closer cut beside the gym

28 December 2026 · M3 · `codex/local-1228-grass`

At the mat, the lawn took up half the picture and read as one flat green carpet. Could a shorter cut and more varied planting give it depth while keeping the clear strip for exercise and the sightline to the Pacific?

## From the mat

![The original lawn on the left and the shorter, varied grass on the right](mat.webp)

Three scales of color variation break up the small repeating patch. Pairs of bent tips rise 11–28 mm above the surface. They follow the triangles of the curved lawn and leave a gap around the cork mat and its rolled end. The first pass showed dark seams where texture coordinates crossed zero. Wrapping the field in both directions fixed them.

## Beside the rill

![The original wide angular leaves on the left and arching sedges in a gravel bed on the right](trough.webp)

The narrow leaves now droop toward their tips and spread from the original crowns. Seven of the sixteen distinct crown positions lay under basalt. Probing those positions against the stone mesh stopped stray blades from emerging through the rock. The gravel is a texture with fine grain and larger chips. An oblique projection carries the pattern down the exposed sides of each bed.

## From farther away

![The garden from the pool, before and after](pool.webp)

![The ocean sightline through the gym, before and after](row.webp)

All four pairs use the realistic look at 13:00 Pacific time in Chromium, at 1200 × 810 with standard quality and reduced motion. Left is the control, right is the third pass. The controller override applied the candidate at the detail load. All views keep the original bed outline, deck, rocks, exercise gear and water.

## Cost and checks

The two existing foliage meshes gained 5,210 triangles together. The four views reported 20,840 additional rendered triangles including passes, about 0.7–1.0%. Draw counts stayed at 1,264 by the rill, 1,422 at the mat, 1,681 by the pool and 1,768 in the gym. No browser errors appeared. These counts describe this camera set and do not establish a frame rate.

Generating the textures and blades takes time when the detail arrives. After the captures, I split this work across three yields and added a teardown check before touching the live shell. A CPU comparison produced identical geometry and texture buffers with and without these yields. The focused tests in `test/workout-garden.test.mjs` also check the walking surfaces, clear mat, repeated binding, texture disposal and cancellation.

Full-size originals, intermediate experiments and capture scripts stay on the PC at `C:/dev/site-takeover-worktrees/tools/out/2026-12-28-workout-garden`. The matching views are in `beforeNoon` and `v3`.
