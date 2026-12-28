# A leaf crossing a pixel

December 28, 2026 · Field notes on the pool terrace

![Two views of the palm and rail shadows, enlarged three times. The upper row shows the old wash. The lower row shows the same edges in the new ink.](shade.webp)

A thin palm leaf would jump from grey to bright stone in one step. The shadow map already gives the artist eight samples. In the old drawing, changing from three lit samples to four moved the red channel from 168 to 187 on a tile where the entire range was 168 to 190. The new wash shares that change across more of the existing samples. It adds no new texture reads or drawing passes.

## Moving along the rail

I slid the eye sideways in 18 steps of 1.25 mm each, keeping the lens and the sun fixed. The [measurements](movement.csv) follow the same 19 positions at 1280 × 800 on the RTX 3080 Ti. In the leaf patch, 105 × 81 pixels beginning at (650, 403), the number of changes over 13 brightness levels dropped from 3,814 to 629. The contrast between the 5th and 95th percentiles went from 22.44 to 22.32. The narrow post shadow held its contrast. A patch of paving in full shade and one of clear sky stayed steady.

The count includes ordinary motion. To check how much came from the pan, I also shifted each preceding frame along the horizontal deck according to the lens and eye height. At the 99th percentile, the difference in the leaf patch fell from 12.79 to 7.22 levels. The figures describe this short pan in daylight.

## What happens on a pause?

One more run caught a different jump. Eighteen of the 19 leaf patches matched the trial exactly. The odd frame followed a 687 ms gap. After 600 ms at rest the 6 m orbit used a 24 m shadow square. Moving again widened it to 32 m, changing the size of every texel. The view already fit inside the smaller square with the motion margin. The camera now checks the space the view needs before adding the margin. It keeps the close fit as the visitor stops and starts. The still views, the walker's fit and the distant zoom steps retain their original sizes.

I repeated the route with three deliberate pauses. The leaf patch had 9,359 changes over 13 levels with the original drawing, 4,315 with the new wash alone and 16 with both changes. The aligned 99th percentile went from 19.06 to 5.09. This comparison measures the image during a controlled pan. Frame pacing needs a separate test.

## The same place in seven looks

![Six steps along the terrace in each of seven looks, before the change to the shadow square](medium.webp)

From the top are the regular scene, Field notes, Pencil, Cosmic, Silkscreen, Brushwork and Thermal. The fine pencil loses the palm on the pale stone. A faint cast shadow there deserves a separate check against the white of the paper.

![Earlier and later drawings at the eaves, the garden and the lounge](controls.webp)

The [WebGL check](../../../../test/coastal-transport-rendering.test.mjs) steps the same piece of stone through all nine sun levels. It checks the brightness range and the largest individual step alongside the bevel, seam and silhouette. The local study `2026-12-28-terrace-shade` holds the cameras, original shader, trial, preview, captures, measurements and scripts.
