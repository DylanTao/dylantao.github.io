# When to keep a fold

At 24 frames a second, could we send visitors all the little movements of a shirt? Even two strips on the sleeves would take more than the space left for the first scene. What if we keep the frames where the cloth changes direction?

## Two sleeves, three gestures

I took the walking, typing and drinking motions from each of the five figures. A small strip of cloth follows the upper arm on each side. The top edge goes with the shirt, and the three rows below it can move. The motion at the hem was a poor guide. The first four figures hardly moved it at all.

I used the site's XPBD solver to test a way to store the motion before trying [Neural Deformable Optimizer](https://github.com/zhojyu/nedo). This trial measures what it takes to send the movement of those two strips. The full garment, a playback routine, shading and body contact still need their own tests.

| Kept samples                     | Compressed bytes per figure | Largest error in a moving point |
| -------------------------------- | --------------------------: | ------------------------------: |
| Every frame                      |                9,414–10,344 |                         0.21 mm |
| Every other frame                |                 6,831–7,555 |                         2.58 mm |
| Every fourth frame               |                 4,982–5,284 |                         3.41 mm |
| At changes in direction or speed |                 4,357–5,212 |                         0.77 mm |

The first scene had **6,805 bytes** to spare on December 29. Even the smallest file in the second row would go over. [All five sizes and errors](rates.csv).

## Where to sample

For each strip, start with the first and last frames. Play a straight line between them and find the point that strays furthest. Save its frame if the error exceeds 0.56 mm. Do the same between each pair that remains. Rounding each coordinate to the nearest half millimeter adds at most 0.434 mm to the distance. The other rows keep quarter millimeters. Each file includes the support indices and the information to recover its sample times.

The accuracy above is relative to the simulated strip. In 33–47% of its free point samples the strip hit the 20 mm movement limit. The limit keeps the strip near the arm and makes the data easier to compress. Body contact and looser fabric could give different results.

I kept the site as it was. A useful next comparison would be one real sleeve at the desk with the elbow bent. Check the cuff against the forearm before judging the folds.

## Repeat

Run from the repository root with Node. The [probe](strip.mjs) reads the shipped models, plays 97 frames of each motion twice to let the cloth settle, and measures the second pass. It checks the decoded movement at every original frame. The output goes outside the site.

```powershell
$env:OUT = Join-Path $env:TEMP "coastal-sleeve-trial"
New-Item -ItemType Directory -Force $env:OUT | Out-Null
foreach ($stride in 0, 1, 2, 4) {
  node artwork/concepts/coastal-home/2026-12-29-sleeves/strip.mjs $stride
  if ($LASTEXITCODE) { throw "Sleeve trial failed" }
}
```

Zero uses the changing sample interval. The other numbers give the interval in frames. The local record is in `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-sleeves/`.
