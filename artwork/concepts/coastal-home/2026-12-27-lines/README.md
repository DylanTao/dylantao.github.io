# Three little programs

At the desk I noticed the bright stripes before I noticed the fingers. The lines ran up to the right edge of each screen. Lowering the light helped a little, until the screens looked asleep.

![At the same desk, rows of white bars give way to two pages of code. The glasses, fingers, lamp reflection and shelves stay in place.](desk.webp)

I gave the resident three things to work on. The big display adds two swells. The other one follows daylight from dawn to dusk. The laptop works out where foam starts. These are invented examples for the scene. Near the chair you can pick out the words. From the home page the changes in line length and colour do most of the work.

![From left, the original phone view, dimmer bars, then the two different pages. In the last view the indentation and the warm keywords survive at phone width.](phone.webp)

The middle view has 35% of the old emission and 45% of its diffuse colour. The bars still dominate the narrow screen. In the last view the desk light, the reflection across the glass and the quarter-power setting when he leaves still work. The [material](../../../../assets/js/home-scene/materials.mjs) puts all three pages on a single 512 × 512 canvas. It takes about 1.33 MiB for the RGBA8 texture with its smaller levels, plus the canvas. The room makes no extra image request. It keeps the original strips available if the browser cannot make the texture or the glass changes shape.

![Realistic and Cosmic, Pencil and Thermal, then Realistic again and a close view of the laptop with the last line inside its bezel.](looks.webp)

Pencil leaves a faint trace. Thermal keeps the warm rectangle. The pages come back with the colour. The first laptop trial clipped the last characters. The shorter example now fits even with a wide system font in the [test using the delivered room](../../../../test/coastal-study-displays.test.mjs).

## Across the glass

Chromium on the PC, Standard, the same figure at 14:45 on October 23, 1440 × 1000 and 390 × 844. The narrow view emulates a phone. I held the pose still and moved the camera 12 mm at a time across seven positions, keeping the same target. In the desktop frames I measured brightness with the weights 0.2126, 0.7152 and 0.0722 on the saved RGB values, from 0 to 255.

| Near screen, seven frames                                | Strips | Pages |
| -------------------------------------------------------- | -----: | ----: |
| Pixels brighter than 210 in the same 170 × 191 rectangle | 16.73% | 2.28% |
| Mean absolute change between frames at fixed pixels      |   2.90 |  6.35 |
| Mean absolute change following the glass                 |   2.31 |  1.25 |
| 95th percentile of that change following the glass       |  15.72 |  8.19 |

More edges cross a fixed pixel as the letters go past. To check the steadiness of the marks themselves I projected a grid of 168 × 184 points on the near glass into each frame and sampled between pixels. The result includes changes in the reflected light and the sampling error around the letter edges. It covers a short turn at one desk distance.

The full desktop view went from 1,461 to 1,449 draws and 2,944,356 to 2,942,100 triangles across passes. The home card went from 1,452 to 1,440 draws. All three original strip meshes stay in the file. The savings are in drawing them.

With motion on, three 3.2-second samples at the desk, looking away and back gave median frame times of 18, 16 and 19 ms before, then 17, 16 and 19 ms after. The corresponding 95th percentiles were 32, 19 and 31 ms before, then 28, 19 and 32 ms after. The moving scene can change its detail level. These short PC runs give little reason to expect a speedup.

## Printed at card size

![The study at one and the fire at night. From left, Realistic, the first Woodblock and the revised Woodblock. The shelves and the side of the chair stand out against slightly lighter ink.](block.webp)

At one in the afternoon the small study missed the existing Woodblock check. With the same figure in the chair, 4.97% of the pixels in the card changed enough to count when switching from Realistic. The check asks for more than 5%. A different figure gave 5.43%.

I tried lifting the whole print, then left the brightness curve alone and separated the five blocks more clearly. The darkest fill now sits a little farther from the ink of the outline. This keeps the stair and the chair visible by the fire. The [Woodblock settings](../../../../assets/js/home-scene/print-look.mjs) belong to that look alone. The two afternoon readings rose to 8.25% and 8.71%. That measures how distinct the views are. I judged the ink from the pictures.

## The dark sleeve

![From top to bottom, desk, fireplace, gym and bath. Across the row, the original shirt, weave alone, two shinier finishes and a lighter shirt. The strong highlight on the right shoulder by the fire leaves the shadow under the other arm much as it was.](shirt.webp)

I tried the filtered weave in roughness alone, lowered roughness by 0.17 and 0.27, then tried 0.12 with 24% more diffuse colour. The brightest line in the fourth study frame runs along the sleeve like a seam. By the fire it makes a bright spot on the other shoulder. The dark fold is still hard to see. In the gym the change is small and the bath shirt stays opaque. I kept the original finish. Next I would look at where the light falls across the arm.

These are comparisons six and seven in [Hands on the keys](../2026-12-27-sightlines/README.md). The trial patches, matched frames, timings, measurements and rejected variants are under `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-lines/` on the PC.
