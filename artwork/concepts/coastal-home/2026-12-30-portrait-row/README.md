# A full stroke on a narrow screen

The desktop view looks past the shoulders to the ocean. In full screen at 390 × 844 the right edge cut into the head. Turning the camera a little was enough for the still at rest. At the finish the seat slides towards the camera and the upper body leans back. The first adjustment still lost part of the figure.

![Original, first adjustment, revised framing and the taller screen](sequence.jpg)

The portrait shot looks a little farther along the rail and opens the vertical lens as the screen narrows. The camera stays beside the bike. Landscape keeps the existing 60° view. The room follows an untouched view through rotation. After a visitor moves the camera the existing controls keep that choice.

## Checking the edges

The [projection sweep](bounds.csv) uses 390 × 1000, six phases and every skinned vertex of all five figures. In normalized camera coordinates the left and right edges are −1 and 1. The original (0) and first adjustment (1) clipped all five at some point. The chosen framing (2) stays inside ±0.94. The widest reach was 0.914, about 17 pixels from the right side. Trials 3 and 4 left less room on the side facing the sea. The test measures the screen bounds. The stills show which way the room opens.

From the repository root, `node artwork/concepts/coastal-home/2026-12-30-portrait-row/bounds.mjs` replays the figures. With port 8080 running, `node artwork/concepts/coastal-home/2026-12-30-portrait-row/phone.cjs <new-scratch-directory>` opens the gym in a touch viewport, selects the bike and rower and turns the screen twice. The probe checks the location of the camera, the direction and the lens. It uses reduced motion and a fixed clock. Physical phone behavior remains open.
