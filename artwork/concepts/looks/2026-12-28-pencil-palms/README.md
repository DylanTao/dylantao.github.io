# A palm in pencil

December 28, 2026 · Little La Jolla

At the pool I could follow the dark joint in the paving all the way to the house. I lost the shadow of a palm as soon as it crossed the stone. Almost every value on the deck came out as bare paper.

![The view toward the house from the narrow strip beside the pool. The palm and the rail interrupt the pale paving.](terrace.webp)

The drawing already knows which of eight samples see the sun. On pale, nearly level outdoor surfaces, I used that fraction to lay down graphite with the side of the pencil. A few strokes follow the stone. They use the existing grain and hatching, with no new texture reads.

![The same four positions during the pan. Above, the original paper. Below, the palm and railing cast shadows.](steps.webp)

I moved the eye 1.25 mm at a time across 19 positions, stopping twice along the way. In the leaf patch, the span from the fifth to the 95th percentile of brightness grew from 2 levels to 21 out of 255. The first pass had a stronger hatch. Trading some of the stroke for a softer tone reduced adjacent changes over 13 levels from 171 to 64 in that patch. In the broad shade below it the count fell from 28 to zero. [Measurements by region](movement.csv).

![Daytime check from the pool, the garden and the sitting room. Original above and lighter strokes below.](day.webp)

The sea and sky keep their value. In the study, the reader moved between runs, so I left that view out of the numerical comparison. A [WebGL check](../../../../test/coastal-transport-rendering.test.mjs) holds the sample fixed and varies the sunlight, the open sky flag and the sun elevation. The original returned the same value for all five cases. Chromium and WebKit now distinguish full, partial and absent sun while leaving the indoor and after-dark samples alone.

![Pencil on black paper, looking across the pool and into the house.](night.webp)

The local `2026-12-28-pencil-palms` folder keeps the two trials, the matched camera path, original images, served replay, scripts and checks. The other looks still need their own comparisons.
