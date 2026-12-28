# A piece of the old wall in the new window

December 28, 2026 · Little La Jolla

The old gym has a curved strip of stone above the window. It closes the gap between the frame and the rock. In [the stratum proposal](../../../../docs/house/sea-front-massing.md) the low rock gives way to a much taller opening. When I looked back through that opening from inside the gym, the strip was still there.

![Two isolated views of the proposed glass from inside the same bay. The old curved header, marked in orange at left, clears the opening on the right.](header.webp)

I took the strip out of the stratum study. The file the visitor walks through keeps it. The other two proposals keep the low shelf and their original parts.

## What is overhead

![Two plans of the same 3 by 12 metre strip. The present house covers most of the garden with low sandstone. The proposal brings a high cedar ceiling to the edge of the gym and opens the rest to the sky and planting.](overhead.webp)

The [637 samples](shelf.csv) run from x 8 to 11 and y −3 to 9 in the house file, at quarter-metre intervals. The rock alone falls below 3 m at 63 points on the north side. The lowest sample is 2.574 m. Averages across the lawn miss this edge.

The last four columns record the first visible surface above 2.5 m and below 12 m, measured from the main floor. Before the correction, five rays through the proposal met the old strip at 2.626 to 3.489 m. All five now reach the cedar at 5.75 m. The other 632 results agree with the earlier proposal. This measures vertical cover. The angle of sunlight is a separate question.

## After the stair hall

I repeated the December 7 survey with the December 28 house. Of 1,414 downward samples, ten changed. Of 1,111 looking inland, four changed. [The fourteen differences](differences.csv) fall at the entrance, its roof and planting. All 704 upward samples agree to the original tenth of a metre. The original two grids used different vegetation exclusions. The repeat preserves both.

At x 2.2 the living room's first continuous cover is still at y −1.30 and z 7.16. In the stratum it starts at y −0.50 and z 5.75. The lower glass in the house spans y −3.486 to −3.474. The frame above the arch reaches z 5.99. The study's −3.5 and 6.0 are rounded design values.

The revised option hides 22,140 triangles of existing parts, including 576 in the strip. The cut takes another 4,583 from the terrain. The blocks add 756 triangles. Finished stonework, seats and lanterns still need their own budget.

## Repeat the survey

From the repository root, use Blender 4.5 in background mode. Choose a new output folder on each run. [The script](survey_front.py) reads the furnished house first and then uses the [massing script](../../../../bin/render_sea_front_massings.py) in memory. It never saves the house.

```powershell
blender -b --factory-startup --disable-autoexec artwork/coastal-home/coastal-home.blend --python-exit-code 1 -P artwork/concepts/coastal-home/2026-12-28-front-measures/survey_front.py -- .jekyll-cache/visual-qa/front-repeat
```

The PC folder `2026-12-28-front-measures` keeps the original sightlines, the rendering scripts, the first proposal with its old strip, the corrected view and the checks. A second run reproduced the four measurement files and the massing log byte for byte. The house file and December 7 measurements kept their original hashes.
