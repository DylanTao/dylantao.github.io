# Where the light stays when Duh rolls

December 24, 2026 · Graphite noir

## The decision

Sirui asked on December 24 for experiments with animation and stylization. When the ball turns upside down, should the light follow the eyes? [A layered approach to character appearance](https://studios.disneyresearch.com/2026/11/16/designing-animatable-stylized-characters-with-multi-layer-3d-gaussians/) suggested a small test with the existing drawing. Keep the face, silhouette and markings on the body. Let the light fall from the page's upper left.

## The views

![Eight evenly spaced poses through a roll. Pencil and chalk before, then pencil and chalk with the light fixed above the ball.](light.webp)

Top two rows are the control. Bottom two are the revision. The small hatching movement follows the roll. The paper eyes still turn all the way over.

![Brightness direction goes around the entire circle in both original drawings. Both revised drawings keep it at upper left.](light.svg)

[Read all 48 samples per row](light.csv). For each pose, sum the vectors from the centre to opaque pixels 17–29 px away, weighted by grey level. Positive x goes right, positive y goes down. The angle describes where the drawing is brightest, including effects of the contour and pencil marks. It is an image measurement, independent of the parameters passed to the gradient.

## What I would keep

I would keep the light above Duh. The pencil drawing stayed between −119° and −113°, the chalk between −131° and −118°. All four rows had zero channel spread. A trial where the strokes spun all the way around almost lost the chalk at half a turn. The chosen drawing lets them tilt by just under ten degrees. It reuses the contour needed for contact, leaves the rest pose intact and adds no animation clock.

In a separate 390 × 844 article test, six scrolls 45 ms apart used to trigger six layout scans and one more on settling. The revised idle path made one on settling in both motion modes. When a new button blocked a reduced-motion peek, the ball stayed at its peeking height through a sideways trip. The earlier version rose 41 px. Neither check covers every moving obstruction.

## Record

`main` from `83b61018f`. Scripts, full-size captures and measurements are in `C:/dev/site-takeover-worktrees/tools/out/20261224-house/` under `graphite.cjs`, `angle-*`, `roll-*`, `scroll.cjs` and `scoot.cjs`. The Playwright check in `test/visual/duh.spec.js` samples eight angles in both themes.
