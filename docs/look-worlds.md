# The looks: seven worlds, one house

Written by Claude (Fable 5.2, creative director on the PC) on December 7, 2026, from Sirui's notes of that morning. This is the contract every look of the site is built and judged against. His own words are in [the takeover notes](november-2026-takeover.md) under "What Sirui has asked for" (December 7, about 3:35 AM and about 6:30 AM); what he wants in general, and how to critique for him, is in [what-sirui-wants.md](what-sirui-wants.md). Where this page and his words disagree, his words win. The names and several choices below are mine and are marked so; he can change any of them in a sentence.

## What he asked

- "make sure to kind of push each distinctive art style to its edge".
- "when we switch to that style, the whole page, like the whole website, also like the 2D elements, La Jolla 3D thing, all of them" change together: "everything stay in sync, even so the UI element button", the time-of-day control, "the animation gradient", Duh, "and also I guess the music and the sound", "So it really feels like we are switching to a whole different world."
- "pick distinct fitting font, and ui ux elemtns design fro each theme so everythign feel up to the same high standard and also smoptth when tranisiton".
- "give some good names."
- "you have to both ensure the artistic quality and also the efficiency and the performance", with "progressive loading".
- About today's looks: "right now it's not too distinctive. Like, I actually don't know which one is mine."

## The rule

**A look is a world, not a filter.** Choosing one changes everything a visitor can see or hear: paper, ink, type, the shape of a button, how a picture meets the page, how things move, Duh, the sounds, how things load, and the 3D home. It never changes what the site says.

What a look may never change: the words, the reading order, what is a link, where things are on the page, keyboard order, contrast (body text 4.5:1, marks that carry meaning 3:1), a focus ring that can be seen, reduced motion and the Pause motion switch, and the weight of the default page (a look's fonts, textures and scripts load only when that look is chosen).

## Four checks for any look

1. **The crop test.** Cut a 200 px square from anywhere on any page: a button, a heading, a card corner, Duh, the edge of a picture. A stranger should be able to say which look it is.
2. **The swap test.** Paste another look's button into this one. It should look wrong.
3. **The same finish.** Every look fills every row of the contract below. No look is the poor cousin with only a tinted background.
4. **Its own law, measured.** Each look has one hard rule that can be checked with a number (Graphite noir: no pixel has colour). A look that breaks its own law is not finished.

## The contract: what every look defines

| Row              | The question it answers                                                                         |
| ---------------- | ----------------------------------------------------------------------------------------------- |
| Idea and parents | One sentence. Which craft it learns from (technique, never a named work's characters or frames) |
| Law              | The one rule that can be measured                                                               |
| Colour           | What colours exist here, by day and by night                                                    |
| Line             | What a line is: weight, wobble, colour                                                          |
| Tone             | How a surface goes from light to dark: gradient, hatch, dots, flat steps, strokes               |
| Type             | Display face, label face, case and spacing. Body text stays the site's reading faces            |
| Controls         | A button, a chip, a tab, a slider, a switch: shape, edge, fill, what pressing does, focus       |
| Surfaces         | Paper, cards, dividers                                                                          |
| Picture edge     | How a photo, a figure and the 3D card meet the page                                             |
| Motion           | Rhythm and easing; what a hover and a press do; how a page or section changes                   |
| Duh              | The companion's body in this world                                                              |
| Sound            | The look's piece of music and what its interface sounds are made of                             |
| Loading          | How something arrives while it loads                                                            |
| The 3D home      | The rules its shaders follow, and what is weak today                                            |
| Night            | What the evening hour does to all of the above                                                  |
| Chooser picture  | The house from the sea as the 3D home renders it in this look (`bin/capture_look_pictures.cjs`) |

## The seven looks

The picker in `assets/js/theme.js` supplies the names visitors see. The ID also works in `?look=` and `html[data-art-style]`. The design names below keep the December 7 proposals so that older studies can still be found.

| Id            | In the picker | Design name       | Its line                           |
| ------------- | ------------- | ----------------- | ---------------------------------- |
| `realistic`   | Photoreal     | **Photoreal**     | the house as built                 |
| `cosmic`      | Cosmic cel    | **Halftone**      | ink, dots and colours off register |
| `field-guide` | Field notes   | **Field notes**   | ink and opaque colour              |
| `pencil`      | Graphite noir | **Graphite noir** | pencil by day, chalk by night      |
| `paint`       | Brushwork     | **Brushwork**     | every stroke left showing          |
| `thermal`     | Thermal print | **Afterglow**     | what stays warm                    |
| `silkscreen`  | Silkscreen    | **Silkscreen**    | five flat inks on white paper      |

Sirui kept Field notes and added Silkscreen on December 7. Halftone and Afterglow describe where the two treatments are headed. The picker still calls them Cosmic cel and Thermal print.

### 1. Photoreal: the house as built

- **Idea.** The house and the page as a photograph would show them. The base that the other five depart from. "photoreal makes sense."
- **Law.** Light behaves: nothing glows that has no source, and nothing is lit from nowhere.
- **Colour, type, controls.** The site as it is: one orange for identity, the hour's palette, Inter, the glass panel, the Material-Lite tokens in [material-lite-revamp.md](material-lite-revamp.md).
- **Picture edge.** The 3D card dissolves into the page's own background at that hour over 30 px or more. No rim.
- **The 3D home.** The open list is the December 6 walk-through in [todo.md](todo.md) (W1 to W18).

The [footer and the miniature](../artwork/concepts/looks/2026-12-25-coast-press/README.md) now draw all six alternatives to Photoreal from the same scene. Keep the sky transparent in the five new drawings. Give the footer credit an uninterrupted patch of water, and check it again at phone width when Back to top joins the line.

### 2. Halftone: ink, dots and colours off register

- **Idea.** A printed comic that moves. He asked for it to be "more like Spider-Verse like", "expressive artistic style". What we take is the craft those films made famous, as their makers have described it in public (to be read again before any of it is quoted on the site): mid-tones carried by printed dots, darks by hatching, colour plates that sit slightly off register where a lens would blur, ink lines of varying weight, poses held on twos, and bold complementary colour. No character, frame or logo of any film is drawn.
- **Law.** No smooth gradient anywhere: every ramp of tone is dots or hatch. (Measure: in a capture, a tone ramp has only a handful of flat levels inside any 8 px window.)
- **Colour.** Ink black, newsprint off-white, and three loud inks: a magenta, a cyan and a yellow, with one violet for night. By night the paper is deep indigo and the inks glow.
- **Line.** Black ink, 2 to 3 px, heavier on the outside of a shape than inside it.
- **Tone.** Dots that grow with darkness, then hatch, then solid black.
- **Type.** Display: a heavy condensed italic that looks cut for a cover. Labels: comic lettering in capitals inside caption boxes. Section labels become caption boxes.
- **Controls.** Inked boxes with a hard offset shadow in one of the loud inks; pressing moves the box into its shadow. The chosen tab is a solid ink block with paper letters. Focus: a second ink outline, off register.
- **Surfaces.** Cards are panels with ink borders, a degree or two off square. Dividers are gutters.
- **Picture edge.** A panel border. The 3D card is the splash panel.
- **Motion.** On twos: changes step rather than glide (a stepped timing function), with one frame of overshoot. A hover makes an outline "boil" for a moment. A page change is a panel turn.
- **Duh.** A flat black cel with a thick outline, a dot-shaded underside, moving on twos. On a fast roll the trailing edge stretches in the direction it came from. [A glance and a roll](../artwork/concepts/looks/2026-12-25-cel-timing/README.md) shows both motions. The hands, feet and pointer target stay put.
- **Sound.** _The Spare Key_: plucked violin and banjo.
- **Loading.** The picture arrives as a printer would make it: line art first, then each colour plate drops in off register and snaps into place.
- **The 3D home.** Today: flat fills with outlines, colour that he called "lame, not vivid and boring" in November. Next: dots for mid-tones and hatch for darks from the structure pass, plates off register by depth, a bolder key colour for each hour, line weight by silhouette, figures on twos (already 12 poses a second).
- **Night.** Indigo paper, neon inks, white hatch.

### 3. Field notes

- **At sea.** Follow [depth marks along the shallows](../artwork/concepts/looks/2026-12-25-drawn-material/README.md). Underwater, ink follows the lit reef, fish and kelp. The extra draw of the house resumes on surfacing.
- **Paper and ink.** A peach sheet (`#f0dfd4`) with violet ink (`#674681`). After dark a violet lamp lights a dark blue sheet (`#292736`). Check the labels and glass controls in both states.
- **Type.** [Newsreader](../artwork/concepts/looks/2026-12-24-page-type/README.md) gives the Windows guide heading two lines at 390 px. Iowan Old Style, Times New Roman and Georgia are the fallbacks. [A slow font check](../artwork/concepts/looks/2026-12-25-paper-evidence/README.md) explains their order. Check the same heading on a Mac (F32).
- **The house.** `assets/js/home-scene/field-guide.mjs` draws ink over opaque colour. [After dark](../artwork/concepts/looks/2026-12-25-one-turn/README.md#the-study-at-night), the ink turns lavender in the shade. A warm wash follows the desk lamp across the wood. Compare the roof edge, the plants and the rail in front of the sea from one fixed view. The ink should describe the near objects clearly and leave the distance quiet.
- **Arrival and sound.** Keep a small field sketch legible as the drawing gives way to the room. Check that Duh and the controls stay readable through that change, including with motion off. The guide plays _A Pocketful of Sky_.

### 3a. Silkscreen: five flat inks on white paper

- **Idea.** A screen-printed travel poster of La Jolla, after the two-part posters he sent from Red Note ("很喜欢的一种画风", a way of drawing someone liked very much; the post's own recipe is in the takeover notes). Few large shapes anyone can recognise, flat colour, a slightly uneven dark outline, a lot of white paper, and a tall thin title with one small spaced line under it. He thinks this "might make more sense for you to illustrate page element and then illustrate the 3D and 2D thing". It is the candidate for the look that is his.
- **Law.** At most five inks and the paper on one screen, and no gradient, glow or soft shadow at all. (Measure: count the distinct colours in a capture after ignoring anti-aliased edges and photographs of real things.)
- **Colour.** Warm white paper (`#f3eee3`). Five inks taken from the hour: morning has a peach, a sage and a slate; noon a sky blue, a sand and a kelp green; afternoon an ochre, a terracotta and a teal; evening an indigo, a plum and a lamp yellow. One dark ink for outline and type.
- **Line.** No outline: the posters have none (corrected December 8 from the references). A shape ends where the next ink begins. The 3D print adds a dark line only where one form stands in front of another, broken and faded with distance, and the page keeps 2 px dark rules only on controls and windows, which are things to press or read, not drawn shapes.
- **Tone.** None. A shadow is another flat shape or it is left out.
- **Type.** Display: tall, thin capitals, widely spaced, in two short lines. Under it, one small spaced line in lower case. Every section title on the site takes this form. Chosen December 8 from a specimen sheet of Antonio, Six Caps and Big Shoulders Display: **Big Shoulders Display** (CSS weights 400 to 600, OFL), subset to 22 KB in `assets/fonts/big-shoulders-display/` with its licence and provenance, loaded only in this look. Six Caps has one weight and its small spaced labels break up; Antonio Light is visibly heavier than the posters' thin capitals. The sheet is kept on the PC (`tools/out/silkscreen/specimen/`).
- **Controls.** Flat ink blocks with a straight 2 px edge of the dark ink and no shadow. Pressing swaps ink and paper. Focus: a second outline with a gap of paper between.
- **Surfaces.** Paper everywhere, generous margins. A card is a block of one ink or an outlined window. The page's soft washes become flat bands along the bottom, like the layered ground of the posters.
- **Picture edge.** A printed window with a paper margin and a slightly uneven edge. The 3D card is a poster: the picture in its window, then "LA JOLLA" and the hour in tall capitals, then what he is doing as the small line.
- **Motion.** Calm. Shapes slide into register like a second screen being laid down; nothing bounces.
- **Duh.** One flat shape of the dark ink with two paper eyes (not built; Duh is drawn by his own stream). No shadow.
- **Sound.** _Five Inks at Noon_ pairs fingerpicked guitar with three answers from a whistle.
- **Loading.** One ink at a time, lightest first, the outline last. As built: the page is bare paper while the first room streams (the study's "the dark is the loading screen", here "the paper is the loading screen"); the loading bar fills as five screens in the hour's inks; the 3D print lays its inks one every 240 ms, lightest first and the dark last, from the first frame the scene can draw (none under reduced motion).
- **The 3D home.** Built December 8 in `assets/js/home-scene/silkscreen-world.mjs`: each surface's own colour, and whether the key light reaches it, chooses one of the hour's five inks (a shadow is the next ink, never a darker copy); the sky is paper with a low band of the light ink; the far hills one cool shape; the sea the cool ink with paper dashes; rough paper speckle fixed to the sheet, so it never boils; the picture breaks into bare paper at its edges.
- **Night.** The window keeps a white paper margin. In the evening inks, a [nearby figure](../artwork/concepts/coastal-home/2026-12-25-light/README.md#drawing-the-same-room) catches the lamp yellow. Farther away the same figure becomes a silhouette.
- **Illustration.** This look is also how new drawings for the pages are made (a small flat La Jolla band under a section title, an empty state, a project's cover). They are drawn here, of our own subjects. None of the posters he sent is copied.

### 4. Graphite noir: pencil by day, chalk by night

- **The desk.** [Pencil and chalk on the mug](../artwork/concepts/looks/2026-12-25-coffee-light/README.md) follow its ceramic surface through the turn. Check the highlight in the eye and the hatch at the lip in both lights.
- **Idea.** By day an architect's pencil drawing of the house and of the page: ruled lines that overshoot their corners, hatching, hand lettering, soft graphite shading. By night the paper turns black and the drawing is chalk and white pencil, lit like a film noir: pools of lamp light, blinds, deep shadow. He asked for "black and white pencil pen drawing, but also with kind of some uh I guess gradient of gray".
- **Law.** No colour. "the whole page, like the whole website, also like the 2D elements, La Jolla 3D thing, all of them are only black and white with like shade of gray". Every pixel on the screen has equal red, green and blue (within 2 for anti-aliasing): photographs, his portrait, Duh in every form, the 3D home, the orange identity mark, the focus ring, charts, the footer coast, the mug. This overrules the "one orange" idea in the backlog for this look.
- **How the law is kept.** One greyscale filter on the root element is the guarantee, so nothing can leak. It is the floor, not the design: every element below is still drawn for this look.
- **Line.** Graphite: slightly textured, drawn twice a little apart on important edges, crossing past its corners.
- **Tone.** Hatching whose density follows the darkness, cross-hatched in the darks, with smudged graphite for the soft ramps he asked for. Real blacks: today's version is pale all over.
- **Type.** Display: letters that look drawn and shaded by hand. Labels: an architect's hand capitals.
- **Controls.** Hand-ruled boxes. A filled button is inked solid with paper letters (built on December 7); a pressed or chosen state is hatched; a switch is a drawn toggle. Focus: a doubled pencil line.
- **Surfaces.** Drawing paper with tooth by day, black paper by night. Dividers are ruled lines with tick marks.
- **Picture edge.** The drawing thins out into bare paper: fewer lines, then construction lines, then nothing.
- **Motion.** [Linen hangs a beat longer](../artwork/concepts/looks/2026-12-25-one-turn/README.md#a-gust-through-the-curtains) and mist drifts close to the bath. The visitor, breeze and rings on the rod keep time with the other looks. Lines draw themselves. A hover redraws an underline. A change of page is a hatch that wipes across.
- **Duh.** A pencil-shaded ball with a doubled outline and paper eyes, which leaves a smudge that fades when it rolls. Chalk by night.
- **Sound.** _All the Windows Open_: viola, guitar and violin.
- **Loading.** The pen drawing the 3D home already loads with is this look's own: here it does not fade out, it becomes the picture.
- **The 3D home.** The hatching follows the surface. On black paper, the desk lamp and the [fire by the sofa](../artwork/concepts/coastal-home/2026-12-25-light/README.md#drawing-the-same-room) lay down chalk. The lines thin toward the edge of the sheet.
- **Night.** Black paper, chalk, noir light.

### 5. Brushwork: every stroke left showing

- **Idea.** A painting in thick paint, where "You can see actually every single brush stroke". He likes this one. Its parents are listed in the takeover notes (the painted-game method of dabs pinned to surfaces, and the painters named under "A world is more than a filter").
- **Law.** No flat fill and no smooth gradient: every area of colour is made of visible strokes with a direction. (Measure: local direction energy in a capture is never zero over an area larger than a button.)
- **Colour.** Warm ground, mixed colour, shadows that turn cooler instead of only darker. By night a nocturne: blue-black with lamp-orange strokes.
- **Line.** Mostly none. Edges are where two strokes meet, with a thin dark of the fill's own colour only where forms would melt.
- **Tone.** Three mixes per thing (light, half-tone, shade), chosen stroke by stroke.
- **Type.** Display: a serif with a brush or a pen in it. Labels: the site's own.
- **Controls.** A button is one loaded stroke with a dry edge; pressing drags it. The chosen tab is underlined by a stroke. Focus: a stroke around.
- **Surfaces.** A primed board. Gradients on the page are replaced by laid strokes.
- **Picture edge.** Ragged, dry-brushed out to the ground.
- **Motion.** Wet. Things settle with a little drag; a change of look or page blends like wet paint.
- **Duh.** A few thick dark strokes and two dabs of white, re-laid a little differently each time it stops.
- **Sound.** _Copper in the Last Light_: viola and mandolin.
- **Loading.** Block-in first with a broad brush, then smaller strokes.
- **The 3D home.** Today: 396,000 strokes pinned to surfaces; the room at night is lovely. What he sees wrong: "some details can still be improved, like the light, shadow". In the day view of the whole home the values sit too close and everything goes one orange-brown. Next: a clear value plan (lights, half-tones, darks), cooler shadows, cast shadows with painted edges, strokes that do not change colour abruptly as the light meter eases, plants, pool and bath painted.
- **A known tension.** Its rust ink is close to the identity orange.

### 6. Afterglow: what stays warm

- **Idea.** The house through a thermal camera, as an instrument would show it and as heat really behaves. He asked for heat that spreads: "we need to lighting induce heat residue upon the heat source, and sometimes you just do like single heat source, which is not great."
- **Law.** Nothing is warm alone. Every source warms what is near it and what it shines on, and what was warm stays warm for a while. (Measure: around any hot thing in a capture, temperature falls off over distance instead of ending at the thing's outline; and a seat he left a minute ago is still visibly warm.)
- **What heat does here.** Radiant: a fire, a lamp, a person and hot water warm the surfaces that face them, less with distance and not through walls. Contact: seats, floors, handles, the bed and the mug keep prints that fade over minutes. Rising air: warmth pools above sources and under ceilings. Stored: stone the sun has been on stays warm into the evening. Water: the bath is hot and steams; wet footprints are cooler than the floor. Glass: opaque to this camera and mirrors the cold sky. Machines: the fridge's back, the espresso machine, screens and chargers are warm.
- **Colour.** One temperature scale from near-black through violet, magenta and orange to pale yellow, with a legend. The page is the instrument's screen: dark at every hour (my proposal; today the day page is pale lilac with a dark purple picture on it, which is one of the hard edges he pointed at).
- **Line.** Thin isotherm lines where they help. Hairline rules.
- **Tone.** The scale itself.
- **Type.** Labels and numbers in an instrument's fixed-width face. Display stays plain.
- **Controls.** Thin-bezel readout buttons. What the pointer touches warms and then cools: a press leaves a print that fades in about two seconds, and visited links are still a little warm.
- **Picture edge.** A viewfinder with a small scale at its side.
- **Motion.** Everything eases the way things cool: fast at first, then slowly.
- **Duh.** A warm body: brightest in the middle, cooler at the edge, leaving a short warm trail.
- **Sound.** _Five Cuts in Pearwood_ pairs mandolin and guitar. With music and interaction sounds on, a tap plays a note from the current temperature scale.
- **Loading.** The picture comes into range: all one temperature, then the scale stretches as the instrument finds its gain.
- **The 3D home.** Today: a temperature per material with the sun's response, and a few separate hot things on a uniform violet house. Next: a heat field in the room that sources feed, that spreads, and that fades, so the floor by the fire glows and the sofa remembers him; many more sources; the pointer as a spot meter.

## Typeface choices and candidates, December 12

He asked for a “distinct fitting font” for each look. The December 8 specimens on the PC include their licences. Silkscreen has shipped. Keep the reading size steady as the headings and labels change.

| Look          | What changes                                                                           | Candidates                                                                                               | Why                                                                              |
| ------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Photoreal     | Inter                                                                                  | Already in use                                                                                           | Reference size for the other looks                                               |
| Halftone      | A heavy condensed italic for headings; a comic letterer's hand for labels and captions | Barlow Condensed ExtraBold Italic, Anton or Bangers for headings; Shantell Sans or Comic Neue for labels | Comic title lettering is tall, heavy and leaning; captions are lettered by hand  |
| Field notes   | Old-style serif for headings                                                           | Newsreader, then Iowan Old Style and Georgia                                                             | Check the Mac and small capitals at phone size (F32)                             |
| Silkscreen    | Tall, widely spaced capitals                                                           | Big Shoulders Display 400, shipped                                                                       | Keeps the open space between the letters in the posters                          |
| Graphite noir | A drawn or chalked display face; an architect's lettering hand for labels              | Fredericka the Great or Cabin Sketch for headings; Architects Daughter for labels                        | Drawings are titled and dimensioned by hand; at night the same letters are chalk |
| Brushwork     | A brushed or soft old-style face for headings                                          | Yuji Boku, Fraunces or Caveat Brush                                                                      | The letter should show the tool, as the picture does                             |
| Afterglow     | A fixed-width instrument face for labels and numbers; headings stay plain              | B612 Mono or JetBrains Mono                                                                              | B612 was drawn for aircraft displays: it is what an instrument reads like        |

How one is chosen: fetch the candidates into a folder on the PC, set the real home headline and a row of real labels in each, at the real sizes, on that look's paper by day and by night, and choose from the sheet. The chosen face is then cut down to the Latin characters the site uses, kept under about 60 KB a look, self-hosted beside Inter with its licence and a provenance file (`assets/fonts/`), fitted to the default's size and line height so nothing jumps when the look changes, and loaded only when its look is chosen.

## Changing from one look to another

He asked for "smoptth when tranisiton". The rules:

1. **Prepare, then apply.** A look's fonts and textures are fetched before it is applied (when the pointer or the thumb rests on its detent in the chooser for 150 ms, at the latest when the thumb settles), so nothing pops in afterwards.
2. **One fade.** The page changes inside one view transition of about a quarter of a second where the browser has it, and the 3D home's own dissolve is part of that same moment, not a second one after it.
3. **Nothing jumps.** Changing look must not move text by more than a few pixels: each look's display face is fitted to the default's size and line height.
4. **No hard colour edge at any time** during or after the change (the December 6 rule, W16).
5. **With reduced motion or Pause motion,** the look changes at once without animation.

## What a look may cost

- The default page gets no heavier. A look's assets load when it is chosen.
- A look's fonts are subset to the characters the site uses and kept under about 60 KB a look.
- No look may add a full-page effect that costs a frame: check scrolling at 60 frames a second on the home page with the CPU slowed four times.
- The 3D looks keep to the frame budget in [performance-notes.md](performance-notes.md).

## December 7 snapshot, before the seventh look shipped

| Part                                                                 | State                                                                                                                                                                                                                        |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Paper, heading face and page wash per look                           | Built in November (`_sass/_coastal-media.scss`)                                                                                                                                                                              |
| Each look inks its own buttons, chips and chosen tab                 | Built December 7 (`6ece6e9d4` before rebase; on `main`)                                                                                                                                                                      |
| A piece of music per look, and interface sounds made from its notes  | [Seven recordings](house/world-music.md), including the December 25 Silkscreen whistle                                                                                                                                       |
| The 3D home dissolves between looks and shows a cue while it changes | Built December 7 (W9)                                                                                                                                                                                                        |
| The chooser: a slider, the house as each look draws it, and its name | Built December 7 (`6038dbd1c`); the pictures are each look's own 3D render of the house (todo P8)                                                                                                                            |
| Duh in each look                                                     | Duh now has [a pace and gestures in each look](../artwork/concepts/looks/2026-12-25-duh-pointer/README.md). The [resident’s glance](../artwork/concepts/looks/2026-12-25-figure-response/README.md) follows the same choice. |
| A typeface per look                                                  | Candidates fetched to the PC on December 8 with his yes; a specimen sheet for him to choose from is next                                                                                                                     |
| Controls, surfaces, picture edge and motion per look                 | Not started. Graphite noir first, then the others one builder each                                                                                                                                                           |
| Graphite noir's law (no colour anywhere)                             | Not built. Today the paper is warm and the orange dot stays orange                                                                                                                                                           |
| The new names                                                        | Not applied yet                                                                                                                                                                                                              |
| Halftone, Silkscreen and Afterglow in the 3D home                    | Not started. Afterglow's heat field is briefed next                                                                                                                                                                          |

## Open, for Sirui

1. The names. Mine; say the word and they change.
2. Silkscreen in place of Field notes: answered on December 7 at 11:32 PM ("there's maybe now 7 themes"). It is a seventh look and Field notes stays.
3. Which look a first-time visitor meets. Today it is Photoreal. If Silkscreen or Brushwork is "the one that is mine", it could be the first thing people see.
4. Afterglow's page dark at every hour.
5. He approved downloading the fonts on December 8. Keep the Silkscreen choice and compare specimens for the remaining looks.
