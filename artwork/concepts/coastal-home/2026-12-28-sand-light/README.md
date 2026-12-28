# Light on shallow sand

Look down on the first dive. The long straight edges across the sand came from the two strongest ripples crossing each other. With the sunlight switched off for one frame, the edges disappeared. The fine ridges beneath them stayed in place.

![Two distances above the sand and a view toward the kelp. The upper row shows the previous rectangular patches. In the lower row the bright edges bend and join.](decision.webp)

The new version bends the sun's path at the scale of the smallest ripple, with the two offsets sampled in different directions. A hand, a fish and the sand beneath it still share the same seven waves. The scene uses the same two noise samples and the same number of passes. The change applies under the Pacific surface only.

![Three samples 50 milliseconds apart show the path of a bright edge at each distance.](motion.webp)

## Comparison

From `a91b70626`, compare the same light at 4:30 pm in Photoreal. At 27 cm and 78 cm above the bottom, hold the camera still for six samples each. The third view looks across the shelf from two metres underwater. The camera and the time going to the underwater shader were pinned in the scene lab. The swim check uses the built site and ordinary controls after positioning the walker on shore.

| Height | Alignment before and after | Mean brightness out of 255 | Contrast, standard deviation |
| ------ | -------------------------- | -------------------------- | ---------------------------- |
| 27 cm  | .247 to .137               | 71.90 to 71.41             | 12.14 to 12.12               |
| 78 cm  | .211 to .105               | 65.92 to 65.56             | 12.57 to 12.46               |

Alignment measures how much of the visible edge strength points along a pair of perpendicular axes. In the central 60% of each frame, smooth luminance by two pixels, multiply each gradient angle by four, then average its unit vector with gradient magnitude as the weight. The table averages the lengths of those six vectors. This catches a tilted grid too. A gentle 25 cm bend left the grid visible. Increasing the bend past the chosen setting started to pinch the edges together again.

The local study is in `site-takeover-worktrees/tools/out/2026-12-28-sand-light`. Run `light.cjs` and `trials.cjs` on the earlier checkout, then `light.cjs --actual` on the revised one and `measure.py` on their captures. The comparison uses Windows Chromium with Direct3D. A physical phone swim remains open.
