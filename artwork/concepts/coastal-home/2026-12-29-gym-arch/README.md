# Could those doors close?

December 29, 2026 · Little La Jolla · Gym and workout garden

I measured the opening in the exported house. The diagonal sill runs 6.22 m between the stone returns. Four parked panes laid end to end would cover just 4.18 m. Their tallest edge reached 2.51 m. The underside of the bronze arch rises from 2.58 m at the sides to 3.48 m at the centre.

![The original opening, the new stack, the same leaves halfway across and the closed wall of glass.](garden.webp)

A fixed fanlight follows all 48 segments of the bronze arch. The straight rail below it carries six folding doors, each about 887 mm wide including its stiles. A fixed narrow light beside the stack lets the tips swing clear of the wall. At the far end, a channel in the jamb receives the leading edge as the leaves straighten. The hinges follow the pair of bronze lines in the stone sill.

![From inside the gym, open and closed. The lower pair shows where the stack meets the sill.](threshold.webp)

The visitor still walks straight out to the garden. The intermediate and closed poses are checks of the same geometry. There is no new control or moving obstacle.

## Checks

[Door tests](../../../../test/gym-glazing.test.mjs) load the shipped shell. They check 96 positions across the closed aperture at nine heights, including just below the curved reveal. They check the panel widths and jamb clearance at one-degree intervals through the 90° fold. A collision test isolates the sill and the doorway on level ground. It checks the normal walking body from both directions and tests the folded stack as an obstacle.

I inspected both sides in Chromium at 1200 × 810. The garden view reported 1,948 draw calls before and after. The two existing meshes keep their materials. Their geometry increases from 352 triangles to 1,370 when the garden detail loads. The original stonework, arched bronze reveal and inlaid threshold remain in place.

## Repeat

From the checkout with the local site on port 8080, the [view script](views.cjs) compares the two door fits using the earlier garden module and the same camera positions. The original captures included the December 28 rill finish. The replay keeps the earlier garden for both views.

```powershell
node --test test/gym-glazing.test.mjs test/workout-garden.test.mjs
$study = "artwork/concepts/coastal-home/2026-12-29-gym-arch"
node "$study/views.cjs" before
node "$study/views.cjs" fitted
```
