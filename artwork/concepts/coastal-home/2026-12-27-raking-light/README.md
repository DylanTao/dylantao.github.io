# Low light on plaster and sandstone

December 27, 2026 · 3D-I · starting from `0dcc92d5a`

![Afternoon at left and low sunlight at right. The bedroom, cliff foot and a second view along the exposed beds.](rooms.webp)

The bedroom wall catches a wedge of sun just before sunset. From the beach the same light skims across the little hollows in the sandstone. I kept the camera still at each spot and moved the clock from 2 pm to 5:46 pm in La Jolla on October 23. The light and the exposure belong to the existing house.

## From arm's length

![Each row compares the previous surface, the first experiment and the chosen finish at the same scale. Above is the plaster, below are two cliff faces.](close.webp)

The first version in the middle gave the plaster a regular grid. The right-hand column turns the grain away from the wall axes and softens it wherever the trowel has polished the lime. On the cliff, some beds have weathered further than their neighbours. The little changes in relief are strongest around them. The grain changes both the colour and the normal used to light the surface.

The upper slope and the steep faces now share one noise sample. On the slope between them both contributions fade to zero before their directions change. A pixel covering 11 mm of plaster or 16 mm of rock gets no fine grain. These are limits on the footprint of a pixel in the shader. No extra texture is downloaded. This is a procedural finish. A separate comparison with normals baked from a high resolution surface and a path-traced view belongs to 3D-B.

## The same turn

I compared the two finishes in one loaded WebGL scene in Chromium at 1440 × 900. Both used the same clock, lens and camera turn in steps of 0.00023 radians. The first two blocks warmed the programs. Then I alternated the order of the finishes in pairs. Each finish has 96 GPU timer readings per view. None of those measured blocks compiled another program. The last column counts all passes.

| View           | Median ms before / after | 95th percentile ms before / after | Median draws for both |
| -------------- | -----------------------: | --------------------------------: | --------------------: |
| Bedroom        |            13.61 / 13.38 |                     23.12 / 16.78 |                 1,428 |
| Cliff foot     |            27.52 / 28.17 |                     34.10 / 40.28 |                 2,564 |
| Along the beds |            19.89 / 18.63 |                     25.17 / 22.82 |                 1,898 |
| Offshore       |            41.48 / 39.60 |                     51.58 / 46.81 |                 4,387 |

The cliff foot was the exception in the short comparison. I repeated that turn in 16 blocks after two warmups, reversing the starting order. In 384 readings per finish the median moved from 24.99 to 25.19 ms. The 95th percentile moved from 29.28 to 31.00 ms. I kept the visible texture at this cost. The two runs do not show a general speed gain.

In the first experiment the cliff and the soil each requested noise. In the final version the two surfaces share it. All three close crops changed by less than 0.1 in mean eight-bit greyscale. The matched view at the entrance changed by at most one level in each colour channel and the closer look down at the flags by at most four. A shortcut to the offshore camera produced a frame without the foreground trees. I used the full route for both builds. The earlier local capture still had the old material. I checked for both grain calculations in the response before capturing the final run.

For the slow turn I followed a 188 × 108 region through 32 frames at each eye. I counted a reversal when a pixel changed by more than six greyscale levels in one frame and back by more than six in the next. The plaster and both rock regions had none. Offshore, at most four of 20,304 pixels reversed in one sample. The capture must copy the image in the draw callback. A first attempt to read it later sometimes got an empty canvas. I kept those failed captures with the test.

## Three steps

![Three matching positions in the passage with the niche lamps off above and at full output below. The stone brightens much more than the face.](face.webp)

The earlier [niche experiment](../2026-12-27-niche/README.md) looked at the walker from behind. Here the camera faces the traveller at 2 pm. The same 185 × 146 patch across the eyes and cheeks averaged 25.7, 25.0 and 25.8 on an eight-bit greyscale with the lamps off. Full output brought it to 29.0, 30.2 and 32.0. The stone is bright by then. The lamps keep their current settings. A physical fitting with a different direction remains open in 3D-H.

The scripts, original frames, first trials, GPU records and the gallery study are on the PC under `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-raking-light/`.
