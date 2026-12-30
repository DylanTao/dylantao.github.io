# Does the light need every bevel?

The edge of a keyboard key catches light. I want to keep that edge in a close-up. For light bouncing off the keyboard onto the room, I tried a simpler shape.

![From the side the keys keep their highlights and gaps. From the door the keyboard sits under the reader's hands.](keys.webp)

The model contains 66 pale keys and three ochre ones. For indirect light only, I used one box per pale key. The space bar has its own width. The three ochre keys stay as drawn. The [fitter](../../../../assets/js/home-scene/deferred/keycap-light.mjs) joins vertices at identical positions before finding the connected pieces. My first attempt split the bevels into 264 pieces. The [test against the model](../../../../test/coastal-keycap-light.test.mjs) checks that each box contains one complete key and keeps its neighbours clear.

## How much room does that leave?

The 750,000 limit belongs to [the lighting calculation](../../../../assets/js/home-scene/static-light-field.mjs). It bounds the geometry sent to the ray tracer, including surfaces out of view. The camera can draw a different number of triangles. See [the comparison on the cliff](../2026-12-29-adaptive/README.md#why-the-lighting-calculation-has-its-own-limit) for why the two counts differ.

| In the lighting calculation    | With bevels | With fitted keys |
| ------------------------------ | ----------: | ---------------: |
| Pale keys                      |      12,408 |              792 |
| Study                          |      29,652 |           18,036 |
| Whole scene after filtering    |     748,351 |          736,735 |
| Room under the limit           |       1,649 |           13,265 |
| Triangle data and index, bytes |  62,861,824 |       61,886,080 |

[Before](regions.csv) and [after](fitted.csv), the collector visited 933 eligible meshes. The main house group includes the shell, cliff, and objects outside a named room. At 369,914 triangles it accounts for half the new total. The largest rooms are the gym (82,318), kitchen (62,408) and library (56,083).

The delivered field takes 307,200 bytes. The lounge sunlight table kept the same sample values. Only its geometry fingerprint changed. A visitor who restores the field skips the fitter. The [first scene budget](../../../../test/test_coastal_assets.py) puts the heaviest opening at 4,189,595 bytes with level-six gzip, leaving 4,709 of four MiB. The calculation saves space during a rebuild. I did not measure a frame rate gain.

## What changed in the room?

[The comparison](result.json) fixes the clock and rebuilds both fields. All 128 probe locations and 32,768 visibility values agree. Of 47,616 coefficients that describe the light, 33 changed at two probes. The largest change was 0.00263. Four 960 × 600 views, including the view along the keyboard above, matched pixel for pixel at the tested hour.

In an earlier run the label on the record changed. The difference stayed after I stopped the record turning and followed the order in which the two pages opened. Starting each run in a fresh browser removed the difference. I used the same procedure for all four views. These pictures cover one hour and one computer.

## Repeat on the PC

Run from the site root with the preview on port 8080 and Playwright Chromium installed. [The counter](count.cjs) stops after the real collector's first pass and checks its totals against the signed field. The first [table](regions.csv) used commit 3c1440e2d3 with the current counting script kept outside the checkout. [The camera test](compare.cjs) temporarily bypasses the fitter in the reference browser. It writes both fields to a scratch directory. Neither script changes the house or the site's cache.

```powershell
$study = "artwork/concepts/coastal-home/2026-12-29-light-count"
$env:OUT = Join-Path $env:TEMP ("keycaps-" + [guid]::NewGuid())
node "$study/count.cjs"
node "$study/compare.cjs"
```

The original images, the room and mesh counts and the earlier runs are in `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-light-count/` on the PC.
