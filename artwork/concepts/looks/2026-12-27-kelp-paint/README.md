# The same dive, two instruments

December 27, 2026 · U1 and L10

At three metres the old painting still had a blue sky. At eight the sand met a false horizon. Looking up from the reef turned the sky strokes into a whirlpool.

![Three metres, eight metres and looking up, before and after changing the paint](brushes.webp)

The lower row starts with the light that reached the swimmer. Five nearby samples load the brush. The sixth sample gives the distance of the surface. Long marks follow the kelp, shorter ones cross the swell. Where a stroke narrows below a pixel, the bristle marks give way first. A silver fin can keep its colour even among the leaves.

## What changed between trials

At dusk the first trial turned the whole plant orange. In the next trial the marks spread farther apart and the warm paint caught less of the leaf. In the last one a small glint on the scales helps pick out a fish in the deep shade.

![Three mixtures at dusk above and at eight metres by day below](results.webp)

## What did the thermometer see?

The old instrument read a strip of sky even at depth. The first repair put the numbers in range but left vertical bands. The last row follows the water across the field of view. The hairlines around the blades come from depth. They leave the spot meter and the temperature scale alone.

![The crossing, kelp and fish in the original Thermal print, first correction and final version](scope.webp)

At 13:00 and 19:10 the meter returned 7.000–10.988°C for 65 submerged rays that missed solid geometry. The corrected range was 17.481–18.108°C. This is the scene’s simulated Pacific, centred on 17.8°C. These values illustrate the rendering model. Looking up at the wave from below now gives a water reading. In five views just above it, the top of the frame read sky and the bottom read water.

## Crossing and returning

![Four points close to the wave in Brushwork and Thermal print](wave.webp)

The camera travelled through eight positions from 21 cm above the moving surface to 21 cm below. When the wave filled the view, Brushwork stopped drawing the house a second time and set aside the individual sky and sea meshes and the indoor light meter. The coat went from 53 texture samples to six. Thermal kept its solid surfaces so the drawing and the pointer could share a reading. Neither count measures frame time.

Both studies used 23 views. Shore and return at both hours matched the starting pixels for both looks. The dry exterior also matched in Thermal. In Brushwork its painted marks varied across loads. The mean largest channel difference per pixel was 4.08 out of 255 after the change and 4.16 between two unchanged runs.

At 390 × 884, the replay switched from Silkscreen to Brushwork, Thermal, Brushwork again and Silkscreen without surfacing. The water stayed about 58 cm above the eye. Surface brought the swimmer back. This was Chromium touch emulation. A real phone still needs a visit.

![At the shallows in Brushwork, Thermal and Silkscreen, then above the water](switch.webp)

The local archive at `C:/dev/site-takeover-worktrees/tools/out/2026-12-27-kelp-paint/` holds the camera pins, runs, failed experiments and comparison scripts. The final change to the temperature shader removed a compiler warning and reproduced all 23 frames and 115 meter samples from the last trial. The drawings started from `60b72bd7f`. The Brushwork comparison used the same print modules at `7ab2401ec`. See `third` and `thermal/final` for the selected views.
