# Where the light lands

The [garden study](../2026-12-29-high-light/README.md) followed the sky down five metres of rock. From the ceiling it still has almost five metres to go. I put two measuring points where the papers lie and twenty on the spines of the books. The roof in the house is still closed.

![Section through the well and three comparisons at the papers and on the highest shelf. A reflective lining helps both papers. An opal panel sends more light towards the high shelf.](section.svg)

The wall behind the computer has a reading light. I wanted to know whether a roof light would help me read on the other side of the desk. Through a well with dark sides the two papers get about 0.03% and 0.12% of the light on an open horizontal surface outdoors. With a mirror lining that rises to **0.63% and 0.68%**. These numbers count only light added through the well. Closing the roof takes that contribution to zero.

## A bright patch on the page

A mirror brings a problem of its own. On June 21 I found paths for direct sun to reach the first paper in 28 one-minute samples and the second in 53. All involved at least one reflection. The samples have gaps. None of the other three dates gave a path to either paper. On December 21, though, the sun could reach two spines 4.4 m above the floor.

A panel that mixes the light across the opening would break up those beams. Under a uniform sky it kept about 39% of the mirror's contribution on the desk. On the top shelf nearest the well the share of outdoor light rose from 0.57% to 0.64%. This would make a better light for the wall than for a page.

## From the chair

Could I see the bright opening reflected in the screens? I found the faces of the three displays in the room model and treated each one as a mirror. The nearest miss is the tilted laptop. Even there the reflection would fall 33 cm above the glass. The main monitor clears it by 95 cm and the side monitor by 1.59 m.

The [screen check](screens.mjs) allows the eyes to move 12 cm either way along and across the desk from the centre of the chair, between 1.10 and 1.60 m above the floor. The distances are vertical, measured on each screen's extended plane. The check rules out a direct image of the opening from those positions. A bright patch of paper or light scattered by a matte surface could still make the screen harder to read.

## Shade for a summer afternoon

The page corners matter. I used both 29 by 40 cm rectangles, including their different angles on the desk. The first sheet can see the ceiling opening only at elevations of at least 68.65°, the second at 71.21° or higher. A reflection off a vertical wall of the well reverses one horizontal component and preserves that elevation.

I'd try a retractable opal panel across the bottom of the shaft. Have it in place when the sun reaches 68°. That gives the model a little room for the width of the sun. The opening can stay clear all winter, including the two December paths to the high shelves.

| Control                     | Minutes covered in 2026 | Diffuse contribution kept at the first page | Second page |
| --------------------------- | ----------------------: | ------------------------------------------: | ----------: |
| Permanent opal panel        |                 263,584 |                                       39.9% |       38.4% |
| Above 68°                   |                  18,686 |                                       95.7% |       95.6% |
| Angle and compass direction |                  12,332 |                                       97.2% |       97.1% |

The last rule also checks whether a ray with the sun's direction could reach either page along both horizontal axes. It saves time with the panel down, but gains only about 1.5 percentage points of diffuse light over the simpler rule. I'd keep the reading lamp and try the simpler control in a model first.

The [year check](shade.mjs) samples every minute from 4 am to 9 pm on the site's La Jolla clock. I allowed 0.4° around the centre of the sun and assumed an ideal diffuser that blocks the direct image. [The monthly counts](shade.csv) include only minutes with the sun above the horizon. The percentages give each daylight minute the same uniform sky, with the earlier pane and diffuser losses. They describe the well's contribution at the two centres with the sheets in their original positions. They cannot forecast room brightness, screen glare or energy use in real weather. I have left space for the mechanism out of this calculation.

## How to repeat the comparison

Run `node artwork/concepts/coastal-home/2026-12-29-study-well/desk.mjs` at the repository root. The [calculation](desk.mjs) uses the same triangle tracer and sun positions as the house. [All 22 points](desk.csv) include the area of the opening visible from the room before wall reflections, the three sky estimates, an upper bound for a clear opening with the same pane loss, and minutes with a path to the sun for each date. The first and last June samples are minutes after midnight in La Jolla.

- The 0.80 by 1.20 m curb leaves a 0.72 by 1.12 m clear opening. I checked the existing ceiling at 117 locations and traced up through the roof. Inside the shaft I replaced the ceiling, rock and planting with straight walls. Above the curb, the ray can meet the surrounding garden. The bronze ridge and crossbar interrupt the two sloped panes. I treated the ends as opaque.
- I used the desk anchors 4.5 mm above the marble. For each shelf sample I cast a ray onto the actual cloth and used the triangle's normal. The shelves, furniture and ladder can shade the points. I left out the moving reader, loose props and light bounced from other parts of the room.
- For each small rectangle in the opening I used both surface cosines, its area and the inverse square of distance. A ray folds at every wall. The trial assumes 90% reflection per bounce and 80% transmission through the glass. The opal option spreads the admitted power evenly in position and with a Lambertian angular distribution, losing a further 20%. These are design assumptions. Real glass, sky and weather can change the result.
- Doubling the grid from 128 by 192 to 256 by 384 changed the estimates by less than 0.012 percentage points. The mixing check uses 32,768 and 131,072 samples. I tested the sun as a point from 5 am to 8.29 pm on March 20, June 21, September 22 and December 21, 2026.

The original room views and earlier calculations are on the PC in `C:/dev/site-takeover-worktrees/tools/out/2026-12-29-study-well/`.
