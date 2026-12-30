# The inside of a bent elbow

![At the bar and at the inside of the elbow. Green spikes on the left disappear on the right.](lit.png)

A small change to how the lizard's cuff follows the skeleton took the [jagged edge](../2026-12-29-shoulder/lizard-inspection-0.5.png) out of both test views. I then checked [eleven poses under light](LIT.md). At the normal camera distance, the change is easiest to see at the top of the lift.

![The adjusted sleeve through the inspection camera. The right half would flag visible crossings in red.](lizard-inspection-0.5.png)

I shifted up to 11 percentage points of the weight from the forearm to the upper arm on 2,241 shirt vertices. A smooth taper across the inside of each sleeve lets the outer cuff follow its original path. A second taper protects vertices that follow the upper arm almost entirely. Without it, a 10-point shift increased the largest edge extension measured in the squat from 26.78 to 32.56 mm. With both tapers and the 11-point shift it dropped to 25.02 mm.

I held the camera positions and poses from [the original test](../2026-12-29-shoulder/README.md). In eleven phases of a pull-up the largest count of pixels marking visible intersections dropped from 51 to zero at the [tripod](lizard-tripod-0.5.png) and from 74 to zero in the close view. The shirt still crosses the arm beneath the visible surfaces. The highest number of crossing edges in a repetition fell from 467 to 91.

The [comparison](matrix.csv) covers 25 poses each for six lifts and 14 recorded clips. At every sampled pose of a lift, the number of crossing edges held or fell. The idle, walk, typing and meal clips kept their original counts. One frame of the recorded dip went from 426 to 428. The gym uses the procedural dip, where the peak fell from 401 to 364. None of these tests measure shading, contact with other objects or the appearance between poses.

## What the site uses

The [adjustment](../../../../assets/js/home-scene/lift-rig.mjs) runs once when the lizard arrives. The shirt follows the existing skeleton throughout the repetition. The other four figures keep their original weights. A [test on all five models](../../../../test/guide-cuff.test.mjs) checks that the lizard uses the same weights as the lit trial and keeps them on a second visit.

The change adds 597 bytes to the [largest first view](budget.csv), leaving 6,028 bytes under four MiB. The extra sleeve player would now put one figure 522 bytes over. I left it out.

## Repeat

Run the [comparison](trial.mjs) from the repository root. It places working copies of the two earlier tests in the output folder, adds the [weight adjustment](cuff.mjs) to the lizard once, and writes the table and diagrams there. Peak counts in the view rows are pixels. All other rows count unique edges. The last two columns give the largest increase in edge length from the rest pose in millimetres.

```powershell
$env:OUT = Join-Path $env:TEMP ("cuff-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $env:OUT
node artwork/concepts/coastal-home/2026-12-29-cuff/trial.mjs
```
