# The joint by the rail

December 28, Windows. A paving joint read as a dotted line beside the pool in Field notes. I drew the three sources of ink separately. The dots came from a change in the surface normal across a tiny bevel. The rail came through clearly in the depth and material edges.

| Facing down the terrace                                                                                | After a small turn                                                                          |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| ![The same rail before and after, with a weaker far joint and continuous near joint below](joint.webp) | ![The new treatment in the lower view keeps the near joint through a small turn](turn.webp) |

The camera now estimates how much ground one pixel covers. Between 5 and 10 mm the pen gets lighter on folds that meet a level surface. Removing the line entirely made the living room floor look like one slab. A little over a quarter of the original fold ink remains when the camera is far away. The shader uses the four samples it was already reading.

## Looking back into the house

![Above and below, the distant cliff, study, kitchen and lounge before and after](frames.webp)

I compared five terrace views, the whole house and three rooms. I used the room controls for the indoor views. Moving the outside camera to the study coordinates had put the lens inside the building shell.

At 1280 × 800, I checked columns 330 through 415 in each terrace close-up. A dark mark is a pixel more than 15 levels below the column's median brightness in the strip. The far joint (rows 621–647) went from 53 dark columns to one in the first view and from 56 to zero in the second. All 86 columns still crossed the near joint (rows 732–774) in both views.

The [WebGL check](../../../../test/coastal-transport-rendering.test.mjs) compares the same pixel on a flat tile, a fine bevel, a material change and a step in depth. It requires a faint line to survive at distance.
