# The edge of the reading light

December 27, 2026. Cave study at 2:45 pm, Chromium on an RTX 3080 Ti, 390 by 1000 CSS pixels at device scale one. Starting point `4bbba8bbe`.

![Left, irregular dark dots above the shelves. Right, the same light and trowel marks without the dots.](edge.webp)

Look up as you start walking in the study. The ceiling changes from a smooth surface to a scatter of black dots and back as you turn your head. The crops show the same part of the ceiling, doubled in size.

## What reached the surface

The rays through the dots met the limestone below the removable roof. The first test, hiding a mesh, gave identical pictures even when the ceiling should have gone. Replacing its material with a flat colour confirmed the surface. I kept the lamps and switched the effects one by one. Removing received shadows and the bump texture left the speckles where they were. Removing the long lights cleared them.

The lamps reach 5.60 metres plus a five-centimetre allowance. The ceiling is at 5.65 metres. Across a triangle the graphics chip interpolates the world position for each pixel. Rounding put some pixels on the far side of the cutoff. In a trial, moving it down a tenth of a millimetre darkened 19,571 of 19,872 pixels in the sample. Moving it up the same distance changed only 301.

The fragment shader now allows an extra ten micrometres at the edge. This applies to the direct receiver checks throughout the house. The CPU bounds, room geometry and stored indirect lighting values are unchanged. The test keeps a point a tenth of a millimetre outside the ceiling excluded. The margin is part of a constant and adds no texture reads or drawing passes.

## Five views

For each view I compared the old cutoff, the new one and the old one again at the same eye. The sample starts at (19, 105) and covers 138 by 144 pixels. A dark dot is a red channel value more than 40 levels below the average of its four immediate neighbours.

| Turn in radians | Dots before | Dots after | Pixels changed | Pixels different on restoring the old cutoff |
| --------------- | ----------: | ---------: | -------------: | -------------------------------------------: |
| -0.018          |           0 |          0 |              0 |                                            0 |
| -0.009          |           0 |          0 |              0 |                                            0 |
| 0               |         272 |          0 |            301 |                                            0 |
| 0.009           |          16 |          0 |             28 |                                            0 |
| 0.018           |           0 |          0 |              0 |                                            0 |

I had expected at least a hundred dots at every angle. Only the original eye met that condition. The three clean sample rectangles stayed identical. Across the full frames the number of changed pixels, from left turn to right, was 0, 21, 1,055, 104 and 18, counting differences greater than one level in any channel. All were within the top 299 rows. Restoring the original cutoff brought every full frame back exactly. At the original eye, the public page independently reproduced the change from 272 to zero. Counts use PNGs before encoding the pictures here.

![A touch turn toward the top shelf. Both thumb controls clear the room name and time.](look.webp)

The Walk route passed at widths of 1440, 1280, 768 and 390 pixels. A separate touch visit to the public page used the Rooms map, Walk here and the right stick. Back returned to the study and restored focus to Full screen. Opening the study and immediately pressing V worked four times on the public page. Two earlier lab probes missed that input. The phone checks ran under emulation. The local folder `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-ceiling` holds the pan, controls and readings. The first material tests are with the [Walk recordings](../2026-12-27-knock/README.md).
