# Where the detail changes

December 27, 2026 · Y20 and 3D-C · local main at `2d196c843`

Sirui asked for more efficient “level of detail” in the [3D plan](../../../../docs/todo.md#the-3d-quality-plan-3d-a-to-3d-m). I tried changing the drawing of two cliff surfaces and the toyon above the gate as the camera passed them. The test had to keep the boundary edges, hide the transition and save time on the way in. I kept the original meshes on the site.

![The same approach from the Pacific in the afternoon. The counts below the images cover the two sandstone meshes and two batches of leaves.](offshore.webp)

## The seam in the rock

![The stone around a window at the original resolution. The left view uses all the triangles and the right uses the first reduction at the same camera position.](edge.webp)

The first cut changed the edges. I set it aside. The next version kept the original indices along the cuts, around the house and at the waterline. I checked all the directed boundary edges of each finished version against its source. The vertex positions, surface normals, colours and baked light stayed in their original buffers.

From the water I could not pick out the switch in the gentle version. Each cliff changed once on the way out and once on the way back. The largest channel difference across those four switches was 19 out of 255. The repeat frames differed by at most one. At this scale a seam at the window would have ruled it out.

![Three crops of the bluff. From the left, the original, the gentle reduction and the stronger reduction. The finest changes are in the bands beneath the window.](cliff.webp)

When I forced the stronger version closer to the house, 21,320 pixels changed by more than eight levels across the view, up from 859 for the gentle version. Those figures include the tree. I would avoid that switch.

## The tree in the sky

![The same toyon at three times the size of the captured pixels. Foliage against the sky changes as the original folds return.](tree.webp)

Each blade has a small ridge. Flattening it saved two triangles per leaf, 1,920 in all. The outer four points stayed put. At the return threshold 550 pixels changed by more than eight levels, with a peak of 87. Even the outward change reached 88. The difference was easiest to see where the leaves meet the sky.

I tried the standing entrance and all 61 stations down the stairs, then returned the same way. All 124 placements succeeded. The two leaf meshes came into the render pass at 62 positions. Neither got far enough away to change. The lower and upper cliff surfaces used their lighter versions at 63 and 57 of the 124 positions respectively. These counts cover submissions, including surfaces hidden behind nearer walls.

## What reached the screen

Median frame interval in milliseconds, with the 95th percentile in parentheses. I forced each version during these pans to isolate the cost.

| View           | Original |  Gentle |  Strong |
| -------------- | -------: | ------: | ------: |
| Offshore       |  49 (60) | 49 (61) | 49 (59) |
| Farther out    |  49 (64) | 48 (56) | 48 (52) |
| Above the gate |  48 (56) | 48 (60) | 48 (51) |

The GPU drew the two cliff surfaces faster offshore. Adding the two individual median draw times gives 1.31 ms for the original and 0.84 ms for the strong version. The full frame there still took 49 ms. The second marine view had a better tail in this run. I would test that again on slower hardware before spending a visitor’s bandwidth on it.

The gentler version of all four meshes took 76,729 extra bytes for the indices with meshoptimizer’s triangle codec and gzip. The stronger took 85,035. I checked the decoded triples up to cyclic rotation. These figures exclude the decoder and request overhead. The initial scene has 6,539 bytes to spare. A later download is possible, but this small change in frame time gives little reason to make one.

## Repeating the test

- I used the site's Draco models and its [static index pass](../../../../assets/js/home-scene/static-triangle-index.mjs). That pass already removes 343 triangles from the two sandstone meshes. I ran meshoptimizer 1.0.1 on the remaining interiors ahead of the visit, weighting normals and colours. I used the browser's exact vertex order. The test rejected mismatched counts or sampled indices and positions.
- The browser trial supplied a second set of triangle indices during the main camera draw. The normal shadow, reflection, picking and walking paths kept the full geometry. When moving away I switched below 0.35 projected pixels of estimated error. I returned to full detail above 0.45. I used distance to the closest point of each bounding box. Those values are a switching rule. Shading can change even inside a fraction of a pixel.
- I used Chromium on the RTX 3080 Ti, Standard quality, 1440 × 900 at device scale one, June 21 at 3 pm in La Jolla. Each of three views had twelve runs of six warmup steps and 28 measured steps. In order the versions were `0 1 1 0 3 0 0 3 1 0 3 1`. The 1,008 frame intervals cover five original, four gentle and three strong runs per view. The counts of returned GPU queries vary. This trial does not measure cold load, memory or phone performance.
- I held the camera still through the reflection update before recording a switch, its previous version and the new version again. [The rows](rows.json) give maximum absolute channel change, pixel counts over 8 and 32, then the coordinates of the largest change. Each still compares the original to the gentle, intermediate, strong and automatic versions and finally the original again. Frame and GPU times are in milliseconds.
- Raw captures, earlier attempts, `rendered.mjs`, `zip.mjs`, `both.cjs`, `held.cjs`, `walk.cjs`, the two drawing hooks and the measurement scripts stay in `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-far-flight/`. The experiment added no runtime dependency or visitor download.
