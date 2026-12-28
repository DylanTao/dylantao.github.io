# Looking west

December 28, 2026 · U1 · Windows PC

From the cliffs I liked the way the water broke up the reflected stone. Turning west at 6:50 pm I still saw [rows of diamonds](../2026-12-27-ocean-light/README.md) running out towards the sun.

![West at 6:50 pm, before above and after below. The reflection breaks up into shorter runs on both sides of the sun.](sun.webp)

## How long is a crest?

At a low angle a pixel can cover a long strip of water. The finer ripples fade out there, leaving two long ones crossing each other. Their wavelengths are 90 and 64.8 centimetres. Both used to travel through patches roughly two metres across, leaving several crests almost parallel in each patch.

I tried measuring each pixel along each ripple. Some views gained detail. Looking west I could still see a mesh. A much finer bend made the nicest still, but during a slow pan over the frozen sea the average change in a colour channel grew from 1.96 to 2.38 steps out of 255.

I kept the same [twelve ripples](../../../../assets/js/home-scene/ocean-spectrum.mjs) and matched the cell widths of the two noise fields to the two longest wavelengths. The denser field still sits at an angle to the other. Only the local position of each crest changes. The wind, the clocks, the transfer of unresolved detail into roughness and the swells that carry the swimmer all stay as they were.

![The sea looking towards the cliff at swimmer height. Each row advances half a second. The lower row uses the shorter bends.](coast.webp)

## What I checked

I compared the previous shader on `d4546e8e9` and the revised shader at six viewpoints, with four frames half a second apart in each. I used these views to choose between the trials. I repeated the original offshore test with four patches per frame and sampled twelve patches in each of the other views. All captures were 1440 × 900 in Chromium with the Pacific clock set to June 21.

The peak measures how much the picture repeats at a single spacing and angle. For each 252 × 78 patch, I subtracted a three-pixel Gaussian blur from the red channel, clipped the result to ±12, applied a Hann window and measured the largest Fourier amplitude outside the centre. I divided it by the root mean square contrast of the clipped patch. These medians use a 256 × 512 transform. The contrast columns help show whether the peak fell simply because the water went smooth.

| View                          | Earlier peak | Revised peak | Earlier contrast | Revised contrast |
| ----------------------------- | -----------: | -----------: | ---------------: | ---------------: |
| West at 6:50 pm               |        1,574 |        1,038 |             7.94 |             7.82 |
| Low over the water at 7:15 pm |        1,453 |        1,295 |             7.79 |             7.44 |
| Across the bay at 6:20 pm     |        1,137 |          817 |             9.68 |             9.63 |
| Swimmer at 4:20 pm            |        1,264 |        1,063 |             9.52 |             9.63 |
| Offshore at 3 pm              |          877 |          751 |             8.81 |             8.67 |
| Farther out at 3 pm           |          586 |          440 |             6.19 |             6.28 |

![An oblique view across the bay before and after. In the second view the diagonal rows break apart sooner.](above.webp)

I can still follow a few diagonal lines at the right edge. In the west-facing pan, six camera steps of 0.00022 radians each, the mean change per colour channel was 2.04 instead of 1.96. The 95th percentile stayed at 8. This includes the movement of the view itself.

The [browser check](../../../../test/visual/desk-scene.spec.js) looks down at open water for half a second. The changed share was 1.47% at 1440 px, 1.15% at 1280, 1.66% at 768 and 0.55% at 390. The same test checks pause, resume and evening light. All four sizes ran on the desktop GPU.

## What it cost

The [readings](readings.csv) include two runs per shader of the water draw alone, timed with WebGL timer queries on an RTX 3080 Ti. The median looking west went from 1.27 to 1.22 ms. Across the bay it went from 1.44 to 1.66 ms. The low view had the largest rise at the 95th percentile, from 2.61 to 3.10 ms. The timings varied between runs. I would check a real phone before drawing conclusions about speed. There are no extra waves, textures or draw calls.

The local `C:/dev/site-takeover-worktrees/tools/out/2026-12-28-west-light/` archive keeps the originals, alternate shaders and measurements. The final runs are `old1`, `live1`, `live2` and `old2`. Run `python measure.py old1 live1 live2 old2` there to compare the first pair of pictures and pool the four sets of timings. I discarded the first two trial scripts’ afternoon labels for the high offshore views because those scripts left the clock at 4:20 pm. The final runs checked every captured minute and camera position.
