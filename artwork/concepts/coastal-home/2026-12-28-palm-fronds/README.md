# A palm against the evening sky

December 28, 2026 · M3 and W2 · Windows PC

In the [display comparison](../2026-12-28-pacific-display/README.md) I could pick out the same broken edges in both versions of the tree. When I nudged the camera the gaps between the leaves moved, even with the wind stopped.

![A single pixel sample on the left, nine on the palm in the middle and a sixteen-sample reference on the right. The smallest leaves disappear in patches in the first view.](leaves.webp)

These are native crops from the sea at 3840 × 2160, looking back at the house at 7:40 pm on June 21. The [palm](../../../../bin/coastal_flora.py) grows 64 fronds. Each has 72 narrow leaflets. The narrowest ends can slip between the centres of two screen pixels. Above six million pixels the house already trades multisampling for full resolution to keep the large colour and depth buffers within reach.

## What changed

I tried blending the four neighbouring pixels first. It softened the leaves and still left holes. Drawing four samples of the geometry filled more gaps. Nine kept the fine teeth visible and preserved a sample at the centre of each pixel.

The [tree](../../../../assets/js/home-scene/palm-crown.mjs) keeps its own material, light, wind and shadow. Only the crown gets a second view, up to 512 × 512 screen pixels drawn at three times the density in each direction. The [air pass](../../../../assets/js/home-scene/haze.mjs) tests each of the nine depths against the trunk and the scene in front, then mixes the light before bloom and the final display curve.

It took a second visit to see this on the site. The model loader used a 4.96 m sphere that included the empty corners of the crown’s bounding box. I measured the leaf tips once, 3.73 m from the centre at most, and allowed for their full travel in the wind. The bounds for the original tree stay intact.

![Six consecutive views of the top of the palm. Above, the previous leaves break into short dashes. Below, the same camera steps through the revised leaves.](shift.webp)

## How much moved

I held the house, clock, light and reflection still, then shifted the projection a quarter pixel horizontally and an eighth vertically per step. The [twelve changes](motion.csv) include the movement that should be there. I used this check for stability. I measured the cost of drawing separately.

| Test in the same 351 × 160 crop                        | Original | Four samples | Nine samples |
| ------------------------------------------------------ | -------: | -----------: | -----------: |
| Mean difference from the reference, per colour channel |     5.73 |         2.48 |         1.81 |
| Channels more than 24 steps from the reference         |    8.98% |        1.27% |        0.24% |
| Mean change per step                                   |     3.95 |         3.01 |         2.54 |

The scale runs from 0 to 255. I made the reference from a 4 × 4 grid of offsets within a pixel, averaging the displayed colours with a 2.2 power approximation to linear light. The first capture prepared the fog twice and lost the palm. I discarded it. On the corrected run, the closing view at the starting position matched the opening bytes exactly. The old scene used local main `4b423e17e`.

## Cost and limits

In the first comparison on the RTX 3080 Ti, two blocks without the nine samples took 62 and 60 ms per frame by the median. With them the medians were 60 and 59 ms. Each block repeated the frozen compositor 18 times after three warm-up frames, ending each draw with a one-pixel read. All four blocks used the trial shader. These timings overlap. They do not tell me that a moving visit is faster.

The extra half-float colour and depth textures take an estimated 27 MiB. The module loads only for a full-screen exterior on capable hardware with a large single-sample buffer. As the camera approaches the tree the blend returns to the centre sample. A view through the house, rain, fog beyond the tree, or the distant transition into the sky calls for the original mesh. The same applies to the other looks, lower quality and ordinary multisampled views. Leaving full screen or hiding the scene releases the textures.

In clear weather and under the marine layer, I saw the extra samples from the sea, lost them on approach and got them back on the return trip. In rain, the ordinary palm stayed visible and the extra module never loaded. The textures were released both on resizing to 1280 × 800 and on returning to the 918 × 480 view inside the page.

The fresh lighting calculation matched the stored light transport from `189936ca9` exactly. Compared with `4b423e17e`, 24 of 47,616 coefficients changed at a single outdoor probe. The triangle and colour fingerprint stayed the same.

The [tests](../../../../test/coastal-palm-crown.test.mjs) check the projected bounds, transition, protected views, render state, disposal and recovery after a failed draw. [Repeat a moving visit](visit.cjs) with the local Docker preview at port 8080 and the hardware Chromium channel. Run each weather condition separately from the repository root.

```powershell
$check = "artwork/concepts/coastal-home/2026-12-28-palm-fronds/visit.cjs"
node $check clear
node $check rain
node $check marine
```

The local `C:/dev/site-takeover-worktrees/tools/out/2026-12-28-palm-fronds/` archive keeps the raw tiles, the failed trials, comparison scripts, timings and browser captures. The desktop visit uses an RTX 3080 Ti. Phone widths are browser emulations.
