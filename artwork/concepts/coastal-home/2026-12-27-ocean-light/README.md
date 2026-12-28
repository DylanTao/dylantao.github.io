# The diamonds in the water

I spotted the pattern while comparing the cliffs from offshore. A regular grid of brown highlights followed the cliff reflection across the bay. Looking down from the higher camera, I could pick out long diagonal lines in the water.

## Which waves?

I measured the two strongest directions of the pattern in a patch of reflected stone. Projecting the patch back onto a level sea put the crests about 0.65 and 0.91 m apart. That estimate ignores surface displacement. The two longest wind ripples in the shader have wavelengths of 0.648 and 0.9 m. Farther out the smaller ripples fade and leave those two crossing at the same angle again and again.

I tried taking both out. The grid weakened and the water lost about a quarter of its fine contrast. I kept all twelve ripples and used the same noise function that breaks up the light on the seabed. Two fields with different scales, one turned about 37 degrees, bend each crest by a different amount. The phase changes with position, so a line can bend without changing the wave clock or adding a texture. The handoff from fine ripples to distant sheen stays in place.

![Two offshore views. Each pair of strips shows the previous surface above the new surface, looking toward the cliff at 3 pm.](bay.webp)

## How much of the pattern remains?

At each of two 1440 × 900 views I measured four fixed patches clear of the controls. I used the red channel for the reflected rock, subtracted a blurred copy, limited whitecaps to twelve levels either way and tapered the edges with a Hann window. The peak is the largest Fourier amplitude divided by the root mean square contrast in the patch. The table gives medians. A lower peak means less of the pattern falls in one direction and spacing. The contrast check guards against getting there by blurring the water.

| View        | Earlier peak | Current peak | Earlier contrast | Current contrast |
| ----------- | -----------: | -----------: | ---------------: | ---------------: |
| Offshore    |        1,503 |          754 |             9.02 |             9.02 |
| Farther out |          905 |          441 |             6.48 |             6.39 |

These are the views I used to choose between the trials. The comparisons below use two more views. The first shows the water at swimmer height, looking toward the cliff at 16:20. The second faces west at 18:50. Each pair reads left to right, earlier then current. The lower row is half a second later.

![At swimmer height, reflected sandstone and turquoise water in two consecutive views.](cliff.webp)

![At sunset light still travels across the water. A trace of the grid remains below the horizon.](west.webp)

The repeated marks are easier to see in the evening. I also tried bending the normals of the longer waves. That did little for the remaining pattern and made both offshore scores worse. I left all ten displacement waves, the height sampler, refraction, surf solver and foam alone.

## What it costs

I drew the four positions on the RTX 3080 Ti in the order earlier, current, current, earlier. In each visit I pinned the clock for four stills half a second apart, then sampled water draws during a small pan. The table gives individual GPU draw times in ms. These timings cover the water pass. The streamed scene's triangle count varied across visits.

| View        | Earlier median | Current median | Earlier 95th percentile | Current 95th percentile |
| ----------- | -------------: | -------------: | ----------------------: | ----------------------: |
| Offshore    |           1.30 |           1.33 |                    1.75 |                    2.06 |
| Farther out |           1.41 |           1.40 |                    1.80 |                    2.18 |
| Swimmer     |           1.10 |           1.04 |                    1.68 |                    1.63 |
| West        |           2.37 |           1.72 |                    5.14 |                    4.29 |

The two offshore tails cost more in these samples. The raw module adds 254 bytes at gzip level six. It uses two spare components of the existing ripple uniforms. Check the evening grain and the cost on a physical phone next.

The previous motion test sampled a strip of beach where gulls could trip the threshold. Keep the exterior check, then aim the camera down at open water. All four saved crops show water. After half a second, 0.68% to 2.01% of pixels changed across the four sizes, above the original 0.2% minimum. Pause and resume passed at each size.

The diagnostic layers, control renders, trial shaders, Fourier measurements and 879 timed draws are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-ocean-light/`. The original spectrum is from `6ef9f9e4b`.
