# Where does the cliff lose its edge?

December 29, 2026 · [Coast asset](../../../../assets/models/home/coast.glb) · [Earlier representation studies](../../../../docs/graphics-representation-review-2026-10.md)

**Keep the mesh.** Seven nearby patches picked up a little curvature around the rocks. At this camera, rendering that detail required 63,317 triangles. Refining the whole cliff required 211,100. Only six color channel values differed between those two frames. The largest difference was six steps out of 255. Despite the 70% reduction, the selective draw took slightly longer here. In the [full house and water comparison](SCENE.md), rejecting cliff tiles outside the view saved 3.2% of submitted triangles at the shore. None of the three views showed a speed gain.

## Why the lighting calculation has its own limit

The [light collector](../../../../assets/js/home-scene/static-light-field.mjs) counts faces that can affect the baked light. It reserves nine 32-bit numbers for positions and three for color per retained triangle. At 750,000 faces those two arrays alone use 36 MB. The ray tracer needs working memory and a spatial index as well. The guard checks capacity before building the index. If the scene exceeds the limit, the calculation stops and leaves the existing indirect light in place.

On December 29 the collector visited 867,590 candidate triangles and kept 748,383. The first field was 307,665 bytes. A visitor downloads that field. The renderer can still submit millions of triangles across the camera, shadow and reflection passes. A hidden wall can cast a shadow, so camera visibility alone is a poor way to reduce the geometry in the lighting calculation. The gym uses [simpler volumes for lighting](../2026-12-28-low-rooms/README.md) while keeping the detailed equipment in view.

### Does a higher limit improve the gym?

I ran [two fresh bakes](bake.cjs) with the same visible equipment. For the second one I raised the guard to 800,000 in an isolated browser and sent the detailed geometry to the ray tracer. That added 10,016 retained triangles. In three views, every RGB value stayed within one step out of 255. The same bound held on a repeat. The 750,000 setting leaves only 1,617 spare faces today. It is a working memory precaution. There is no performance cliff at that number.

![Left, the lighting calculation uses a simplified shape. Right, it uses all the equipment faces. The three rows show the rack, bike and free floor.](bake-pairs.jpg)

| Geometry for indirect light | Candidate triangles | Retained | Geometry and index bytes |
| --------------------------- | ------------------: | -------: | -----------------------: |
| Simplified equipment        |             867,590 |  748,383 |               62,864,512 |
| Full equipment              |             877,606 |  758,399 |               63,705,856 |

All 128 samples stayed in place. On the [repeat](bake.json) five samples changed their light response and four changed their visibility estimates. In the 960 × 600 PNGs, 1,415 color values changed at the rack, 1,156 at the bike and 686 on the floor, out of 1,728,000 per image. Small differences between runs also occur in the ray counts. These comparisons cover one early-afternoon sun angle. These bakes ran in a fixed order with other work on the machine, so the bake durations cannot establish a faster method.

The collector used to copy both arrays before building the index, even after it had counted the retained triangles exactly. Passing the filled arrays straight through avoids copying 35,922,384 bytes here. Rebuilding the real cache with this change preserved all packed light values, sample positions, visibility data and the lounge geometry fingerprint. A browser using the resulting 307,675-byte cache skipped tracing. The saving applies when calculating the light.

Run `node artwork/concepts/coastal-home/2026-12-29-adaptive/bake.cjs` from the repository root with the local site on port 8080. The script writes its snapshots, lossless captures and result to `.jekyll-cache/visual-qa/geometry-bake/`. Both inputs come from the checkout. The alternate limit and geometry apply only to the test page.

## What the trial borrows

[Nanite](https://dev.epicgames.com/documentation/en-us/unreal-engine/nanite-virtualized-geometry-in-unreal-engine) chooses among hierarchical clusters as the camera moves. This test uses a fixed grid with a few levels per patch. The [3D Gaussian Splatting](https://repo-sam.inria.fr/fungraph/3d-gaussian-splatting/) and [2D Gaussian Splatting](https://surfsplatting.github.io/) projects learn a representation from images. Here the existing cliff supplies the oriented disks directly. [SuGaR](https://anttwo.github.io/sugar/) studies how to recover a mesh from a learned representation. Our conversion test keeps the original face basis, so it gives an optimistic cost for reconstruction and says little about the quality of a trained model.

![Equal crops show the effect on the foreground boulders, the edge of the sandstone shelf and the distant silhouette. Broad Gaussian footprints bleed beyond the rock.](comparison.png)

## What changed on the screen

The near view costs 110,598 triangles for the full source mesh and 40,137 after rejecting tiles outside the camera frustum. Those two pictures matched exactly. Spending some of the difference on curved edges brought the count to 63,317. A tangent estimate from the authored normals bends each eligible midpoint by at most 25 mm. The extra triangles interpolate existing shape. They cannot recover geological detail missing from the original.

The middle row shows why it matters which faces become splats. A few large triangles turned into a brown veil above the rock. Keeping broad and thin facets opaque cut mean error from 10.59 to 1.89. The guarded hybrid still took longer than drawing the original.

| View and method             | Submitted triangles | Median ms | Repeat median ms | First run p95 ms | Mean error / 255 |
| --------------------------- | ------------------: | --------: | ---------------: | ---------------: | ---------------: |
| Near, source                |             110,598 |       0.4 |              0.4 |              0.7 |                0 |
| Near, uniform refinement    |             211,100 |       0.3 |              0.3 |              0.5 |             0.30 |
| Near, selective refinement  |              63,317 |       0.5 |              0.5 |              0.9 |             0.30 |
| Middle, source              |             110,598 |       0.5 |              0.4 |              1.1 |                0 |
| Middle, raw hybrid          |              68,285 |       1.0 |              0.8 |              1.7 |            10.59 |
| Middle, guarded hybrid      |              65,912 |       0.8 |              0.7 |              1.9 |             1.89 |
| Far, source                 |             110,598 |       0.5 |              0.5 |              1.5 |                0 |
| Far, 2.5 px mesh            |              62,462 |       0.3 |              0.4 |              1.1 |             2.02 |
| Far, 5 px mesh              |              39,630 |       0.4 |              0.4 |              0.5 |             4.36 |
| Far, raw splats             |             219,204 |       5.6 |              6.0 |              6.7 |            18.08 |
| Far, guarded hybrid         |              69,883 |       2.0 |              2.1 |              2.6 |             5.70 |
| Far, expanded triangle soup |             109,602 |       5.6 |              5.8 |              7.1 |             1.19 |

The 2.5 px setting preserved the silhouette better than the 5 px setting. In a continuous 73-frame pullback, its peak change in the error between frames was 2.36 steps, versus 4.26 at 5 px and 5.56 with the guarded hybrid. The camera crosses tile boundaries and switches tiers. This measure includes both ordinary movement and abrupt changes. The next test should check for visible jumps while reversing direction near a threshold.

## How the comparison works

- Six cliff foundation primitives from the site's Draco asset, with fixed vertex lighting and the same camera for every method. Removing water and the rest of the house makes holes and edge spill visible. The pale blue background shows where other geometry normally fits.
- 92 patches grouped by face centroid on an 8 m grid. Coarse tiers cluster vertices into 0.38 m and 0.78 m cells. Positions shared across patches stay locked. The camera selects a tier from the cell's approximate projected width at the nearest part of each patch. These thresholds guide selection. They do not bound the image error. Selective refinement spends more geometry above 32 pixels per metre.
- Each nondegenerate face supplies a center, two signed tangent vectors and an average color. A transparent quad evaluates a Gaussian in that basis. Depth bins order the instances each frame. Each ellipse costs two submitted triangles. The raw hybrid swaps the far tier for these ellipses. The guarded hybrid samples the reduced mesh and keeps facets longer than 1.45 m or with very small cross products as triangles.
- The reconstruction check deliberately retains the ordered tangent basis. Inverting that basis recovers three corners per sample, with no shared vertices. Signed directions and corner order would generally be unknown from a covariance alone. Expanding 109,602 samples into reusable position and color arrays took 1.5 ms median CPU time at each view in the first run. Including the upload, draw and readback brought this to 4.5–5.6 ms. A static conversion could be cached. The expanded arrays alone cost 7.89 MB against 2.79 MB for the indexed source buffers. Per-face averaging loses color variation. These results apply to this mesh-derived proxy. They do not measure learned splats, topology inference or a production virtualized geometry renderer.
- The full-detail indexed estimate uses one float position, one float RGB value per vertex and 32-bit indices. The selective version retains multiple resolutions and needs an estimated 6.10 MB. The guarded hybrid needs 5.14 MB. These are per-method buffer estimates. The harness holds multiple variants at once. Driver allocations, JS objects and scene textures are outside the estimates. Building all experimental banks in the first run cost 387 ms after decoding. A live version would need preprocessing.

## Repeat the test

With the checkout's npm dependencies and Playwright Chromium installed, run the following from the repository root. Choose a fresh run name each time.

```powershell
$study = "artwork/concepts/coastal-home/2026-12-29-adaptive"
node "$study/run.cjs" sample
node "$study/sheet.cjs" sample
```

Playwright intercepts every request locally. It writes the 30 unscaled frames, measurements and comparison sheet to `.jekyll-cache/visual-qa/adaptive/sample`. [First run](results.json) and [repeat](repeat.json) include asset hash, camera poses, counts, timings and the pullback. The runner checks that the source loaded, that split counts agree and that submitted primitives match the draw plan. Any browser or WebGL error fails the run. An early run caught an invalid bounding sphere from two-coordinate quad positions. Its timings were discarded and the fixture now uses three coordinates.

Chromium 145 used ANGLE D3D11 on an RTX 3080 Ti. Frames were 768 × 432 at pixel ratio one. Each method had ten warmups and 60 small camera movements with rotating draw order. Times cover selection, uploads, drawing and a synchronous one-pixel readback. Timer granularity was about 0.1 ms. Small timing differences are inconclusive. A separate twelve-frame sequence measures change in the per-channel error. Image errors average absolute RGB differences across the foreground union, excluding the shared background. These isolated timings cannot predict phone performance, the complete site's frame rate or its offline lighting budget.
