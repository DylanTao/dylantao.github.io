# The house from the sea: three massings

Move D of `docs/house/architecture-review-2026-12-07.md`. Drawn by Claude Opus on December 7, 2026, from a brief by Claude as creative director, for Sirui to choose from. Nothing in the house has changed. The massings are plain volumes laid over the real model in memory by `bin/render_sea_front_massings.py`, rendered in Cycles with the real sun for La Jolla, and the house file was never saved.

**His words.** On December 7: "the arhciitecutralnness of the overall exterior and intorioer and how to be both nice comfy, and also experiemntal and avangarde". On November 18, that rooms "have more protected and comfy feeling for safety instead of all exposed, though should still have great view", and "an open grass area for yoga or to chill". The review's first finding: from the sea the house has no figure. It reads as five material languages in forty metres with no line that holds them.

## The measured site

Blender coordinates: Z up, +Y toward the sea (west), +X north. From the sea, north is on the left of the picture. Measured in the model on December 7.

| What                                 | Measured                                                                                                         |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| The notch                            | About 27 m wide between the headlands (x -13 to +14). The house front runs 29 m, x -14.3 to 14.8                 |
| Main floor                           | Living room, kitchen, study, bar, gym, lawn, tub, terrace and pool deck all at z 0                               |
| Bedroom floor                        | z 1.5. Upper floor z 2.6 (behind y -9.3)                                                                         |
| Living room glass                    | y -3.5, x -5.1 to 5.1, 6.0 m tall under an arched lunette that starts at 3.3                                     |
| Study glass                          | y -0.8, x -12.5 to -8.7, 5.7 m tall; the library ceiling is at 5.65 to 5.75                                      |
| Bedroom glass                        | y -3.4, x -8.4 to -5.3, z 1.5 to 5.1                                                                             |
| Gym front                            | x 6 to 11, glass line about y -1.5, head 2.6, frame header to 3.5                                                |
| Rock shelf over the lawn and the gym | Underside z 3.3 to 3.7, from y -3 out to about y 9 (x 8 to 11)                                                   |
| Cave ceiling over the living room    | Its lip at y -0.8 to -1.3, z 6 to 7.2: it already overhangs the glass by 2.2 to 2.7 m                            |
| Terrace                              | y -3.4 to 4.8: 8.3 m deep in front of the living glass. x -8.5 to 8.0                                            |
| Pool                                 | x -7.8 to 3.0, y -1.1 to 3.7                                                                                     |
| Terrace over the beach               | 6.7 m (beach about z -6.7 to -7.0; sea level taken at -7.45)                                                     |
| Bar (listening room)                 | x -12.7 to -8.4, y 6.0 to 10.2, z 0 to 2.95: on the terrace level, standing 5.4 m out past the terrace edge line |
| Supper gallery                       | On the bar's roof, deck z 3.06, y 6.3 to 11.3, x -12.4 to -7.1, pergola to 5.5                                   |
| South rock canopy (the "triangle")   | Underside z 5.75 out to y 11.5 to 13.7, front to 14.1; its sloping top falls from 10.9 at y 0 to 9.4 at y 13     |
| Tub and cold room                    | Tub x 10.8 to 12.6, y 4.5 to 6.7; cold room x 13 to 14.8, y 3.7 to 7.0                                           |
| Lift                                 | x -14.3 to -12.7, y 8.4 to 10.3, beach to z 2                                                                    |
| Clifftop                             | About z 7.0 over the living room, 8 to 9 to the north, 10 to 11.8 over the south and the headlands               |
| Rock over the highest ceiling        | About 1.1 m over the living room's lunette at the front, about 5 m over the library, about 2.3 m over the gym    |

The sun on the section (a cut perpendicular to the cliff; the profile angle is the sun's height as the section sees it):

| Day and hour      | Altitude | Profile angle          |
| ----------------- | -------- | ---------------------- |
| December 21, noon | 33.7°    | 84.6° (along the face) |
| December 21, 3 pm | 17.3°    | 23.5°                  |
| December 21, 4 pm |          | 9.1°                   |
| December 21, 5 pm | set      |                        |
| June 21, noon     | 75.5°    | from the land side     |
| June 21, 3 pm     | 60.1°    | 60.4°                  |
| June 21, 4 pm     |          | 47.5°                  |
| June 21, 5 pm     | 35.0°    | 35.2°                  |

At noon the sun stands south and runs almost along the face in both seasons, so any roof shades the glass at noon. The sun that matters on this west face is the afternoon sun. Sunset on December 7 is at 4:43 pm.

## What the three share

- **The flat triangle goes.** In every option the south canopy over the study, the supper gallery and the bar is re-cut as level beds of uneven thickness. Its top is 9.6 at the front (the old front was 9.4), one bed set back to 10.8, its front pulled in from y 14.1 to about 12.6, the underside kept at 5.75.
- **One family of materials.** Sandstone as found and as cut (three close tones so beds read as beds), cedar where a hand or a body touches, thin dark bronze for frames and edges, glass. Hidden in every option: the black steel and glass façade and the lunette, the brushed brass of the library, the patio door, the pavilion and the terrace rails, the bedroom's brass fin window, the gallery's walnut pergola, posts, rails and slats, and the bar's umber plaster walls and gable. The full list per option is in `massings.json`, written by the script.
- **The terrace edge** is one line of frameless glass at y 4.78, carried round the gallery and the loggia.
- **The bar sits in the rock.** Its plaster box becomes cut rock with one bronze-framed window, so the south end reads as headland, not as a cabin.
- **Everything he uses stays where it is.** No floor moves. The pool, the lawn, the tub, the baths, the bar and the gallery keep their places.

## 1. The stratum

The rock over the notch is re-cut as one level brow at the height of the library ceiling, z 5.75, lined underneath in cedar, running the full width from the south canopy into the north headland. Its front follows the house: 3 m in front of the living glass, 2.5 m in front of the gym, out to y 13 over the study and the gallery. Above it a second bed steps back 0.5 m. All the glass stands back under it to one head height, 5.75, in thin bronze frames at one rhythm. To give the gym a front under one level line, the low rock shelf over the lawn is cut away (in memory, about 4,600 terrain triangles). What changed from the starting point: the brow is level at 5.75, not lower, because the library and the living room are already that tall; and the gallery and the bar are not a second band below the terrace, because they stand on the terrace level, not under it.

- **For the visitor:** a deep timber ceiling over the whole terrace front, the rock at your back, the living room keeps nearly its full height (5.75 against 6.0 now). The brow shades the glass all day in June until about 3 pm; at 5 pm the sun reaches 3.6 m up the glass. In December the low afternoon sun comes in under it, up to 4.4 m at 3 pm: shade in summer, sun in winter. To keep the glass in shade at 5 pm in June the brow would have to be about 8 m deep, which is a roof, not a brow.
- **Costs:** the north shelf over the lawn and the gym goes, which changes the gym's cave character into a tall room. The brow is one long overhang of rock spanning 29 m; it needs to be believed (rock that deep and level reads as concrete if its front is clean, so the front is broken into beds with jogs). It removes the living room's arched lunette.
- **From the sea:** one dark slot across pale rock with the clifftop flat above it. The strongest single figure of the three by day. At night one long band of light.

## 2. The lantern row

The cut stays rough. Each room pushes one cedar frame 0.9 m out of the rock, glass at its back, a box you can sit in. Five frames on the terrace line share one head height, 3.2, set by the rock shelf over the gym (3.3): study, bedroom, kitchen, lounge and gym. The bar and the cold room have smaller frames at the two ends. The supper gallery is an open cedar frame on the bar's roof. Between the frames the rock comes down to the terrace as piers of different widths, with stone seats at their feet; above them it rises in beds without a fascia. Three small glass and bronze lanterns on the clifftop answer the frames over the study, the bedroom and the gym. What changed: one head height of 3.2 for all five, because the shelf over the gym fixes it; the living room keeps its height behind the frames, under rock that comes down to a 0.9 m deep lintel.

- **For the visitor:** a window seat in every room with timber on three sides. The most enclosed rooms of the three: the sky seen from the sofa drops from about 47° now to about 24°.
- **Costs:** the living room loses its tall window: its glass ends at 2.9 m under the frame. The frames shade the glass only near noon in section; their side cheeks cut the low south-west sun, which the section cannot show. The most pieces of the three. From straight on by day it can read as windows in a wall; the piers and seats are what stop it reading as shop fronts, and that is a detail question, not a massing one.
- **From the sea:** by day a row of timber boxes in rough rock, best seen from the three-quarter view where their depth shows. At night the strongest image of the three: a row of separate lights of different widths, like lanterns hung in the cliff.

## 3. The wing

One thin cedar plane comes out of the south canopy and flies over the terrace and half the pool to the north headland, its underside at 3.6 (just under the shelf over the gym), its edge 6.5 m out from the living glass at y 3.0, tapering to a 6 cm bronze edge. Between the plane and the rock wall is a slot of open sky 0.8 m wide. Thin bronze rods hang it from the rock every 2 m. The glass under it is one wall, 3.6 tall, sliding away. Above the plane the rock is cut in beds. What changed: the plane runs at 3.6, not higher, because the gym shelf is at 3.3 to 3.7 and the plane has to meet it; and there are rods to the rock, not columns, so the terrace stays clear.

- **For the visitor:** the largest covered outdoor room, about 6.5 m by 16 m, under a roof with the sea in front. The line of sun through the slot is the point of the option; where it falls is in the table below.
- **Costs:** the living room loses most of its height to the sea: glass to 3.6, and the sky seen from the sofa drops to about 13.5° under the plane, plus the slot. The plane is the most structural claim of the three and must look thin and must look held.
- **From the sea:** from a boat at deck height the underside is in its own shade, so the plane reads as a thin dark line, not the bright blade the brief hoped for. It reads as a pale blade from above (the three-quarter view) and at night, when its cedar underside is lit by the rooms.

Where the line of sun through the slot falls, on the section through the living room:

| Hour | December 21                                            | June 21                                                |
| ---- | ------------------------------------------------------ | ------------------------------------------------------ |
| 9 am | The slot is in the cliff's own shadow                  | The slot is in the cliff's own shadow                  |
| Noon | A band on the floor, within 0.5 m of the glass         | A thin band on the terrace about 1.5 m from the glass  |
| 3 pm | A band on the glass from 3.3 m to 3.6 m, into the room | A band on the glass from 2.2 m to 3.6 m, into the room |
| 5 pm | The sun has set                                        | A band on the glass from 3.0 m to 3.6 m, into the room |

So the line of sun is an afternoon event, and in winter it is thin. From 9 in the morning to about 11 the cliff shades the slot in both seasons, because the sun is behind the house. The sundial works from about noon to sunset, mostly as a high band on the glass, not as a line travelling along a rock wall. A wider slot or a slot set into the rock behind the glass line would give more; I did not draw those.

## The sheets

Each option: the present house small on the left (from the sea at 3 pm, at 9 pm, and in section), the option large from a boat 78 m out on December 7 at 3 pm, then at 9 pm and in section, and along the bottom the three-quarter view from the north, the same view as the boat at 4:55 pm, and the terrace at eye height. The sections are cut at x 2.2, through the lounge, the pool and the terrace, with a person 1.75 m tall on the terrace. The sun's rays drawn on them are December 21 and June 21 at noon (solid) and at 3 pm in December and 5 pm in June (dashed).

![The stratum](../images/sea-front-massing-stratum-2026-12-07.webp)

![The lantern row](../images/sea-front-massing-lantern-2026-12-07.webp)

![The wing](../images/sea-front-massing-wing-2026-12-07.webp)

![The four from the sea, by day and at night](../images/sea-front-massing-compared-2026-12-07.webp)

Shade on the living room glass, from the section (glass at y -3.5):

| Option      | Cover's edge on the section  | December 21, 3 pm            | June 21, 5 pm                | Noon, both seasons |
| ----------- | ---------------------------- | ---------------------------- | ---------------------------- | ------------------ |
| Now         | y -1.3, z 7.2 (the cave lip) | Sun on the whole 6.0 m glass | Sun on the glass up to 5.6 m | Glass in shade     |
| The stratum | y -0.5, z 5.75               | Sun on the glass up to 4.4 m | Sun on the glass up to 3.6 m | Glass in shade     |
| The lantern | y -2.65, z 2.9 (frame head)  | Sun on the glass up to 2.5 m | Sun on the glass up to 2.3 m | Glass in shade     |
| The wing    | y 3.0, z 3.6                 | Sun on the glass up to 0.8 m | Glass in shade               | Glass in shade     |

The section sees only the sun's height. The lantern's side cheeks and the headlands also cut the low south-west sun of a winter afternoon; the section cannot show that.

To render again: `blender -b --python-exit-code 1 --python bin/render_sea_front_massings.py -- --out=DIR`, then `python bin/render_sea_front_massings.py --sheets --out=DIR --docs=docs/images`.

## Triangles added and removed

On December 7 the light bake used 746,286 of 750,000 triangles. The table records the drawings from that day. See [the revised counts](../../artwork/concepts/coastal-home/2026-12-29-supper-rail/README.md#what-changed-in-the-model) for the December 29 studies.

| Option      | Removed (hidden objects) | Massing as drawn | Built, estimated | Net, estimated   |
| ----------- | ------------------------ | ---------------- | ---------------- | ---------------- |
| The stratum | 21,564 + 4,583 terrain   | 756              | about 10,000     | about 16,000 out |
| The lantern | 21,564                   | 1,344            | about 11,000     | about 10,000 out |
| The wing    | 21,564                   | 1,056            | about 8,000      | about 13,000 out |

The massing counts are boxes. A built version needs worn edges, bed jogs and real frames: I estimated about four to six times the box count for the rock, plus new window frames (the frames removed come to about 4,000), a bronze rail for the gallery, and the cut faces of the stratum's carve. Most of what is removed is brass detail and the walnut pergola, which is why all three free triangles rather than cost them. These are estimates from the model's counts, not built and baked. The first-scene download should fall with the triangles, as long as the cedar reuses the tub's material and no new texture is added; I did not measure it.

## Recommendation (mine, Claude Opus; to be overruled)

I would build **the stratum**, with two things taken from the lantern row.

- It is the only option that gives the house one figure from the boat by day: one dark line in pale rock under a flat clifftop. That was the review's first finding and the brief's first test.
- It keeps the living room's height and its light (5.75 m of glass against 6.0 now), shades the glass on a summer afternoon until about 3 pm, and lets winter sun in. The other two buy their shade by lowering the glass to 2.9 m and 3.6 m.
- It replaces the most material with the fewest pieces, so it frees the most triangles.
- From the lantern row: give the study and the bedroom a deep cedar window seat inside the glass line, so the refuge he asked for on November 18 is there at the scale of a body; and keep the three small glass lanterns on the clifftop above the deep rooms (move B).

What it costs and why I accept it: the low rock shelf over the lawn and the gym goes. That shelf is the one place where the house is truly inside the cliff today, and the gym becomes a tall room under the brow. If Sirui values that cave more than one level line, the lantern row is the next choice, and it is the better option at night.

The wing I would not build as drawn. From a boat its underside is in shade and it reads as a thin dark line, not a blade, and its line of sun is a high afternoon band, not a sundial. Its strength is the covered outdoor room, which the stratum's 3 m brow gives in part.

## Before building

- **At the roof lights, December 29.** The original planting followed a slope that the new roof cuts through. [The three comparisons](../../artwork/concepts/coastal-home/2026-12-29-roof-garden/README.md) favor one long bed behind the glass. Keep ten centimetres clear around the frames in the drawing. The shade at the bedroom chair stayed the same in the five samples. Try a lighter version from the stair and gate before fitting it to the house.

- **Above the chair, December 29.** In the first high roof drawing the bedroom frame crossed a step of 1.2 m. [Moving the top bed back 55 cm](../../artwork/concepts/coastal-home/2026-12-29-evening-cedar/README.md#where-the-roof-steps) gives the frame 25 cm to spare. The three openings keep their positions. [The ledge](../../artwork/concepts/coastal-home/2026-12-29-evening-cedar/README.md#at-the-reading-chair) gets a little diffuse light through a lined well. Keep the lamp beside the chair.

- **At the desk, December 29.** [The three screens](../../artwork/concepts/coastal-home/2026-12-29-study-well/README.md#from-the-chair) miss the reflection of the proposed roof light, even with a small lean. A reflective lining admits June sun to both papers. [The year study](../../artwork/concepts/coastal-home/2026-12-29-study-well/README.md#shade-for-a-summer-afternoon) favors a retractable diffuser at the ceiling when the sun reaches 68°. Keep the reading lamp.

- **Above the three rooms, December 29.** [Measured in the current house](../../artwork/concepts/coastal-home/2026-12-29-high-light/README.md), the study lantern floats and the bedroom lantern sits across a joint. The revised positions fit a smaller pitched roof. Test a lined opening above the desk before cutting the cliff.

- **The study opening, December 29.** [The fixed sill and the moving bookcase](../../artwork/concepts/coastal-home/2026-12-29-window-books/README.md#a-fitting-study) leave room for a short return at the end of the reading bench. Allow space for the reader to stand. A second person can pass on the pool side if they step 58 cm across after clearing the door. Keep the long bench until that turn feels natural.
- **Measured again after the stair hall, December 28.** [The survey and the opening seen from inside](../../artwork/concepts/coastal-home/2026-12-28-front-measures/README.md) confirm the terrace edge and locate the low end of the gym shelf at 2.57 m. The stratum study now omits the curved header that belongs to the old window. This adds 576 triangles to the 21,564 removed in the original study. The December 7 sheets and estimates above remain as drawn.
- The gym shelf at 3.3 to 3.7 governs any level line across the front. The stratum removes it; the lantern and the wing are fitted under it.
- Do not let level rock read as concrete: every long cut face needs its bed lines, small jogs and worn edges. The beds in these massings are random but deterministic; a builder should place them by eye from the sea view.
- **At the stair, December 29.** [The view from the table](../../artwork/concepts/coastal-home/2026-12-29-supper-rail/README.md) shows why the terrace glass must stop at the foot of the stair. Keep the existing walnut handrails and bronze uprights around the landing. The pergola comes off in all three drawings.
- **From the sofa, December 29.** [Five seats and the return from the pool](../../artwork/concepts/coastal-home/2026-12-29-sofa/README.md) favor the taller brow. Keep the lower doors and their head. Above them, [five panes](../../artwork/concepts/coastal-home/2026-12-29-sofa/README.md#above-the-doors) let each upper post meet a lower one. The original seven equal bays would run through both openings.
- In the lantern and the wing drawings the north end (the two cave arches over the bedroom and the bath wing, and the pale edge of the lawn) is left as it is now. Only the stratum re-draws it. A built lantern or wing must carry its language to that end too.
- **At dusk, December 29.** The night image here lights the glass itself. [The comparison from the water and the sofa](../../artwork/concepts/coastal-home/2026-12-29-evening-cedar/README.md) uses clear panes, room lights and light bounced off the cedar. Carry one dim, continuous length above the doors into the next drawing. The live scene still needs a night check after the roof is built (move J).
- **Over the pool, December 29.** [The camera sweep](../../artwork/concepts/coastal-home/2026-12-29-pool-camera/README.md) favors the high brow with the five upper panes. Include all six bronze posts as solid volumes in the camera grid. In the lantern row the pier and seat cross the route to the pool. Keep the seating inside the study and bedroom.
- **Over the weights, December 29.** [The high window](../../artwork/concepts/coastal-home/2026-12-29-gym-light/README.md) follows the diagonal gym arch and retains the 3.70 m ceiling behind it. The low shelf still protects the lawn better than either extension. The visitor keeps the existing roof.

## Sirui's answer

On December 11 he left this question to the models with the sixteen others that waited for him: “you can probably figure some answer yourself. No need to bother me with those things.” Decided that day on the MacBook by Claude (Opus 5.5): the recommendation above, the stratum with the lantern row's window seats and its three clifftop lanterns ([todo.md, Q2](../todo.md#decided-without-him-december-11)). The steps under “Before building” still come first.
