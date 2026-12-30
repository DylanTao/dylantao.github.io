# The first part of the pull

![The catch, middle and finish from both sides of the machine](reach.jpg)

From the side the hands looked straight. Seen from above, the elbows still swung wide of the wrists. The seat now leads the pull. The bar starts 2 cm farther forward. The torso starts about 2° forward and the arms draw the handle in after the knees drop. The seat, knee paths, equipment and distance between hands stay the same.

Across five figures and both arms the largest sideways bend fell from 52.76° to 40.43°. The largest angle between palm and forearm fell from 53.05° to 40.59°. The largest pitch error fell from 7.94° to 7.63°. The elbows reached 142.56° at most. The [grip test](../../../../test/rowing-grip.test.mjs) keeps the 35° finish limit, tightens the whole stroke from 55° to 43° and checks that the elbows stay below 165°.

## Why there is still a bend

Given the shoulder, hand and lengths of the two arm segments, the elbow can move on a circle. [Sampling it every 0.05°](limits.mjs), with the elbow outboard of the shoulder and the pitch error below 12°, leaves the following limits at the catch. These are constraints on the five existing models. The broad heads and shoulders and the width of the handle mean the rigs have different spans.

| Figure in manifest order | Lowest sampled bend | Current bend |
| ------------------------ | ------------------: | -----------: |
| 1                        |               37.6° |        39.6° |
| 2                        |               39.4° |        40.6° |
| 3                        |               38.6° |        39.7° |
| 4                        |               38.6° |        39.7° |
| 5                        |               32.1° |        32.8° |

Allowing the elbows to fold in front of the torso can reduce these angles but brings them toward the centre of the body. A small bright seam at one thumb in the articulated model was present in both close views. It remains visible at high magnification.

## Replay

From the repository root run `node artwork/concepts/coastal-home/2026-12-30-catch/limits.mjs` and the [stroke probe](../2026-12-30-wrist/probe.mjs) against the current files and the same paths at `32d07f03c1`. The comparison uses 121 samples at 48 Hz plus six named points per hand. With the site at port 8080, run `node artwork/concepts/coastal-home/2026-12-30-catch/angle.cjs <new-scratch-directory>` for the six views and close-ups. The script holds the stroke at three drive fractions. The production animation keeps moving.
