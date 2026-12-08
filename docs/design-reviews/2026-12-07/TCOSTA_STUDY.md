# Thiago Costa's site (tcosta.com): a study for Sirui

Sirui named Thiago Costa his favourite designer on December 7, 2026, and asked for his site to be studied before the portfolio book and the Crafts section are designed: "study the tcosta.com thing we have like seen to kind of borrow some inspirations there from animated design to 3D world building to kind of music bundled storytelling with great audio design and the kind of game map design, etc. But for us, it's kind of slightly different."

This page is our own written analysis. The site was seen on December 7 and 8, 2026, in Playwright Chromium on Sirui's PC, behaving as a visitor: the pointer moved, the page scrolled in steps of about 840 px a second, buttons were clicked and keys held. About 300 captures and 20 contact sheets stay on the PC as private study material (`C:/dev/site-takeover-worktrees/tools/out/tcosta-study/`). None of his pictures, text, fonts, models, audio or code is in this repository.

Read it the way `docs/design-reviews/2026-12-07/DESIGN_SKILLS_STUDY.md` says outside work is read: as evolving examples to learn from, never to take whole. The swap test at the end of section 5 is the guard.

---

## 1. What is there, in the order a visitor meets it

1. **Home (`/`).** Pure black. One paragraph centred at 583 px: Calibre 28/34, warm grey `#979492`, links in white semibold (Fey.com, Wealthsimple, X). A rule, a drawn signature that writes itself, "T COSTA" in small caps. Top left a sidebar toggle; top right two quiet labels with a small d-pad icon, **Fragments** and **Impermanence**. The page is 900 px tall and does not scroll. The page is the front door of two games.
2. **Sidebar** (a native `<details>/<summary>`, works without script). Opens in about 600 ms: the page shrinks into a rounded black card inset about 8 px and moves right; a 216 px dark grey column holds **Essays** (Fragments, Impermanence), **Craft** (Worlds, Interfaces), **Pinned posts** (five Fey posts). Section heads 12 px monospace, links Calibre 15/24.
3. **Fragments, the game** (right arrow or the label). A walk through a small foggy world of six places, each with one word (Consciousness, Conformity, Distance, Becoming, Judgment, Creation). Fixed high camera, tiny traveller with a torch, keys to move, Esc quits back to the page.
4. **Impermanence, the game** (down arrow or the label). A brick breaker played with the home page's own letters: a paddle rises under the paragraph and the ball breaks the words.
5. **Essay: Fragments (`/fragments/`)**, December 1, 2026, "13 minutes read", 3,895 words, 23,679 px tall at 1440. Why the world exists, then how it was made, in eight chapters.
6. **Essay: Impermanence (`/impermanence/`)**, November 16, 2026, 10 minutes, 22,175 px. Why a game, and how its level, rules, difficulty and music were made. A small live version of the game plays under its title.
7. **Worlds (`/worlds/`).** Ten portrait tiles in a 5 by 2 grid across the full width (gutter 12 px); a click opens the landscape full screen; "Experience Fragments" at top right.
8. **Interfaces (`/interfaces/`).** 41 silent looping MP4s of product screens in a masonry wall, one pause button for all.
9. **Pinned posts** (e.g. `/posts/designing-feys-feature-page/`): ordinary articles in the same reading frame (title Financier 48 px, body Calibre 20/31 at 670 px, silent loops as figures), marked "Imported from X".

---

## 2. Sirui's four things, with the numbers

### 2a. Animated design

- **The page turns into the world.** Click Fragments on the home page: nav and controls fade in about 480 ms; at about 800 ms the paragraph starts to bend line by line like cloth in wind (drawn into a canvas `lorn-smoke` sized to the text block, 674 by 433); by 1.4 s the letters smear into wisps; by 2.4 s the smoke is gone and the screen is black.
- **The world turns back into the page.** Esc in the game: the cavern dims with the torch last (about 1.1 s), black for about 0.4 s, then the paragraph comes back from blur to sharp in about 0.8 s and the signature redraws stroke by stroke.
- **Impermanence's start**: down arrow; nav gone by 400 ms, signature and rule drop away by 660 ms, a short white paddle slides up by 860 ms, the ball appears at about 1.5 s and waits for Space.
- **Essay openings are small films.** Fragments: title, dek and player at first paint; a silhouette traveller with a torch walks along a horizon line at the bottom; the 135 px title's gold gradient is lit from the torch side, and the dek lights word by word. Impermanence: a blue glow rises under the title (about 300 ms), then a paddle and ball play on their own.
- **Live figures** that answer a click or the pointer: a city stepping Clay → Texture → Light → Fog (each step a crossfade of about 400 ms); six material spheres where "Take the surfaces off" fades the textures in about 1.2 s and a warm light follows the pointer; a walk cycle driven by distance walked; footsteps leaving prints and rings; a camera angle dropping from above to the side; a memory chart following the walk.
- **Interfaces shown moving**: each MP4 plays only while on screen (6 or 7 of 41 at once), `preload="none"`, muted, looping; one pause button stops the wall.
- **Worlds lightbox**: the tile grows into the full landscape in about 450 ms, arrow keys step, Esc closes in about 330 ms.

Timing language (computed styles): UI transitions 0.14 to 0.3 s with `cubic-bezier(0.22, 1, 0.36, 1)` or `(0.16, 1, 0.3, 1)` (quick start, long soft landing); reveals 0.7 to 1.4 s (`opacity 1.4s ease`; a mask sweep of 1.15 s `cubic-bezier(0.45, 0, 0.2, 1)`). Keyframes include `lornAway`, `blurFadeIn`, `article-rise`, `article-lit`, `article-trace`, `essay-leaving-*` (a veil when leaving a page). Built with Astro (client router, view transitions), React only inside figures.

Cost: the home page ships about 0.6 MB before any click (53 KB fonts, 486 KB script, 11 KB HTML); the smoke and the 358 KB game engine come only after the click.

### 2b. 3D world building

- **What you see**: a miniature world under a fixed, high camera (about 35° by his account), a figure about 40 px tall, fog hiding most of it, one warm torch and a few warm windows or slits of light as the only colour; blue-grey fog against orange flame. Stone gives way to asphalt, buildings, then plain concrete geometry as the story goes on.
- **How it is made** (his essay plus the traffic): WebGL; Draco-compressed GLB models, KTX2/Basis GPU textures through a WASM transcoder, WebP colour/normal/AO maps per place. A high-detail model baked down (his figure: about 3 million triangles in the concept, 41,237 in the game). Scanned surfaces (Quixel Megascans). Composition settled in clay before texture. He says agents wrote all the code; his prompts were concept art, sketches, rough Blender renders, colour palettes, even an emoji. The light "at the flame" sits a little ahead of it so shadows read.
- **Streaming as you walk**: about 54 MB over the first minutes (26 GLB = 9 MB, 49 textures = 42 MB, 15 MP3 = 2.7 MB, 8 WASM). His figure: the first 7.6 MB (cavern and traveller) arrives in about 2.5 s; the rest arrives while you walk; places you can no longer reach are released (74 MB to fetch for the whole walk, at most 583 MB held on the GPU). On our line the first lit frame came 6 to 14 s after the click.
- **Controls**: arrows or WASD; a "Move" hint with a d-pad icon once the world is lit; P pauses; Esc quits. The pointer does nothing in the world. Phones are not offered Fragments.

### 2c. Music and sound in the storytelling

- **How sound is offered**: nothing sounds before a click or key. The game's first words are a caption, "Best experienced with headphones" with a headphones icon (about 3 to 8 s in). The AudioContext resumed on the launching click, never before (measured). Essays have a player bar: a human narration with the narrator named, 23 minutes long for Fragments and 16 for Impermanence, back and forward 15 s, speed, and on Fragments a separate **background music** switch (a note icon) that lays a music bed under the voice.
- **Narration tied to the text**: the spoken word is lit in pale blue with a caret, the bar's title becomes the current chapter's name, the progress bar is cut into chapter segments; once you scroll the bar shrinks into a small "Listen" pill at top centre.
- **Fragments' sound** (file names, and his opening-timeline figure): three notes D, A, F in the dark at about 3.1, 4.0 and 5.8 s, the torch catching near the third, "Move" and "the music rises" together at about 8.5 s. Ambience per place (`cave`, `deep`), foley tied to state (`bridge-planks`, `bridge-creaks`, `bridge-breaks`, `struck`, `solved`), a cello sample, a breath `ah`, and story cues named like chapters (`the-crossing`, `the-mountain`, `the-doubt`, `her-note`, `the-walls`), MP3 of 50 to 400 KB fetched per place. Footsteps change with the surface and leave prints in snow or rings in water (his "four dimensions": image, sound, response and time arriving together). A door's musical passage moves from G minor to A. One puzzle is a voice split into three strands that becomes intelligible as you align them.
- **Impermanence's music is computed**: every sound is synthesised in the browser and follows the harmony of that moment: the paddle plays the root, broken letters climb the scale, losing a ball is part of the piece. Over five levels the harmony moves from B-flat toward F minor (labelled Home, Building, Not yet resolved, It lets go); a licensed song's instrumental opening emerges at level 4 and its drums and voice at level 5, when the game stops being losable. The essay draws this as a staff with chords per level.

### 2d. The map

Neither game has a map screen: Fragments is one path (about 1.3 km, six places) under a fixed camera, so the world is its own map. The map design lives in the essays, as diagrams of the same journey:

- **The route as a strip**: places as soft grey blobs (The cavern, A bridge of stone, A bridge of rope, Snow) on a white path, the traveller an orange dot, the camera's view a dashed orange diamond sliding along; places behind go darker as they are released. About 1310 px wide.
- **The places as a contact sheet**: six stills, each with a name and its word in grey ("A cavern · Consciousness"); on a phone a swipeable stack of cards.
- **The opening as a score**: four lanes (Screen, Words, Sound, Download) from 0 to 12 s, a playhead, a large running time ("1.9 s"), and "Play it" to run the opening in the frame above.
- **Distance as the clock**: a ruler under a walking figure; GPU memory as bars over "Metres walked" 0 to 1,274; the camera angle as a slider from above to the side.

So "game map design" on his site is: a world drawn to be read from above, and the same journey drawn again as clean maps, timelines and scores.

---

## 3. Why it feels the way it does

1. **Black and one warm light.** `#000` ground, text from warm grey `#979492` to `#ECEBE9`, white only for links and emphasis; in the worlds the only colour is fire. The site has the game's light.
2. **Very little at once.** Home is one paragraph and two words. A game screen is the world plus one hint. An essay screen is one column, one figure, a faint rail and a pill.
3. **The page is the stage.** Games start out of the page you are on (its words become smoke or bricks) and return into it: no route change, no loading screen. His line: you are never looking at a loading screen, you are looking at a dark cave.
4. **Two faces, each with one job.** Financier Text for titles (135 px on the essay, 48 px on posts), Calibre for reading (20/31 at 670 px, about 70 characters a line; three figure widths 670, 850, 1310), 12 px monospace for labels.
5. **Fast controls, slow scenes.** The interface answers in 0.15 to 0.3 s; worlds, smoke and light take 1 to 3 s. The interface never makes you wait; only scenes ask you to.
6. **Sound is asked for.** Headphones suggested, never assumed; a human narrator; music a separate choice.
7. **Craft shown with numbers and credits**: triangles, megabytes, metres, seconds, degrees; narrator, scanned materials and song named.
8. **What he leaves out**: hero image, project grid, about page, CV, theme switch (always dark), comments, newsletter, tags, search, a real footer, and any caption on the Interfaces wall.

---

## 4. Where it is weak, or would not suit us

- **Hidden discovery.** The two game labels are small and grey, the sidebar is behind an icon, nothing says what Worlds or Interfaces hold. A visitor who does not click reads three lines and leaves.
- **Interfaces teaches nothing.** 41 loops without a word: beautiful, but you cannot tell what each screen solved. For a researcher's work that is the wrong half to borrow.
- **Weight.** Fragments streams about 54 MB and peaks near 600 MB of GPU memory; Interfaces moves 25 MB of video in one scroll; the Fragments essay about 5.6 MB once scrolled. Harsh on a phone plan or a slow line.
- **Phone.** Fragments is not offered at all; essays drop to 19/28.5 at 350 px and 27,772 px long; big figures become sliders and card stacks (sensible, but much is lost).
- **Accessibility: careful, not complete.** Most figures carry real text alternatives (e.g. a canvas described as six spheres under a movable light); the sidebar is a native disclosure; reduced motion turns the smoke into a plain fade of about 1 s and stops figure animation. But 15 of 31 images in the Fragments essay have empty alt, the games are keyboard-only with no text equivalent, the byline grey `#7D7B79` on black is only about 4.6:1, and some figures speak through orange vs grey alone.
- **Deep links and Back.** Games have no URL; Back from inside Fragments leaves the site; a Worlds picture in the lightbox cannot be linked. A portfolio book needs every spread linkable.
- **Long reading.** Essays run 13 to 16 minutes; the rail and narration carry them. The dark page with grey text tires the eye without them.
- **Always dark**, which suits his game; we have six looks, several light.

---

## 5. For us

Each idea: what, why, and what makes it Sirui's rather than a copy. Our setting: a house on the La Jolla coast, six drawn looks (a seventh, screen print, to come), Duh the companion, music composed in code, one orange.

### The architect's portfolio book (Crafts; full screen, double spreads, page turn, two parts, rail at the right)

1. **Draw the journey again as a map on the spread.** In Part one (architecture and its iterations) a double spread can hold one strip map of the house: rooms as soft shapes on a path, the camera's view as a dashed shape, older iterations dimmed behind. Why: his best figures are maps, timelines and scores of what you just saw, which is what an architect's book is. Sirui's: drawn in the current look's manner, with our real metres, triangles, bake hours and the dated iterations from the November notes.
2. **One live figure per spread, one idea each.** The right page holds a small figure that answers in under 300 ms: a room stepping massing → materials → baked light → the look's drawing pass; a light the reader moves across our materials. Why: his figures each teach one mechanism. Sirui's: the stair hall, the study desk, our own pipeline steps.
3. **A score for how a look loads, opening Part two.** Four lanes (Screen, Words, Sound, Download) with a playhead and "Play it". Why: it makes invisible craft as clear as anything on his site. Sirui's: our looks, our composed cues, our measured download, and it doubles as a performance record.
4. **Large numbers, quiet labels.** A big figure in the reading face with one grey line under it. Why: engineering becomes readable at book scale. Sirui's: our numbers, set in each look's type, the one orange as the only accent.
5. **A narrated chapter, word by word.** Optional "read to me" with the spoken word lit and the chapter named in the bar; music bed as its own switch. Why: a long book becomes something to sit back in. Sirui's: his own voice if he records it, never a synthetic voice presented as human; the bed from our code music.

### The chapter rail on reading pages (and the book's rail)

6. **Ticks that open into names.** At rest a short tick per chapter, the current one longer and brighter; under the pointer or on keyboard focus they open into titles in 300 to 400 ms with `cubic-bezier(0.22, 1, 0.36, 1)`. Why: the calmest wayfinding on his site, and it costs nothing to load. Sirui's: on the right as he asked; ticks drawn in each look's mark (pencil stroke, brush dab, pixel); in the book, Part one and Part two with spreads under each.
7. **The player shrinks to a pill.** After scrolling, the full sound bar becomes a small centred "Listen" pill. Why: sound one tap away without covering text. Sirui's: Duh can sit on it, and it is our existing sound switch, not a second one.

### "Find your way" map of the 3D house

8. **A strip map, not a floor plan.** The house as places on one path (beach → cliff stair → hall → rooms), soft shapes with a name and one word each, the visitor an orange dot, visited rooms brighter. Why: his route strip reads in a glance and is navigation and memory at once. Sirui's: each word says what the room is for in his work (Research, Crafts, Fun, Notes), drawn by the current look.
9. **The view as a wedge on the map.** What the visitor sees shown as a dashed wedge that turns with the orbit. Why: it ties 3D to 2D without a busy mini-map. Sirui's: it is Duh's line of sight when Duh leads.

### Music per look and interface sound

10. **Interface sounds that follow the harmony.** Clicks, hovers and opens play notes from the chord the look's music is on at that moment (root for main actions, scale steps for lighter ones). Why: Impermanence shows every action becoming part of one piece instead of a beep. Sirui's: we already compose in code; each look has its own instrument (violin, cello, piano, clarinet, guitar, whistle) and key, so the same click sounds different per look.
11. **A harmonic arc over a visit.** Move from a home key toward tension and resolve at the end (his B-flat toward F minor over five levels). Why: progress felt without being told. Sirui's: tie the arc to the coast's day (morning to night), or to the book's two parts.
12. **Ask for sound as he does.** One caption on the first gesture that can start sound, never autoplay, music separate from effects. Why: sound feels chosen. Sirui's: Duh makes the offer.

### Loading per look

13. **The dark is the loading screen.** Each look opens on something true to its world that needs almost nothing (a page being ruled in Field notes, one graphite line on black in Graphite noir, a primed canvas in Brushwork) while the first room streams; the first light comes when it is ready. Why: his single most transferable idea. Sirui's: our six manners each have their own first stroke, which is job N17.
14. **Time notes and words to the load.** A few notes in the dark, a caption, the light, then the first hint, timed so the download ends under them. Why: waiting becomes an overture. Sirui's: our own composed notes per look; never hold longer than the load needs (his is about 8 s; ours should show the house in about 3 s on a fast line).
15. **First things first, then release.** Load the first room and Duh first (his first 7.6 MB in 2.5 s), the rest in walking order, and free rooms that cannot be seen. Why: this is what lets 54 MB start fast. Sirui's: the order is the house's own path; it also helps phones.

### The 3D home's moves from room to room

16. **Let the page become the place, and come back.** Entering the house from a reading page, the page's words lift into the look's medium and return the same way on leaving (his: out in about 2.4 s, back in about 1 s from blur). Why: it joins reading and world, the thing Sirui said he does not yet know how to use 3D for. Sirui's: sea spray and coastal wind, graphite dust, brush mist; reduced motion gets a plain 1 s crossfade.
17. **A steady high camera between rooms.** Keep one high angle and let fog and light carry the change, with one warm light as the anchor. Why: his calm comes from a camera that barely moves. Sirui's: the La Jolla light at the chosen time of day is the anchor, not a torch.

### The home page's first screen

18. **Fewer things and two clear doors.** A short paragraph in his voice, the name, and two doors (into the house, into the book), nothing else above the fold. Why: his first screen says everything by holding back. Sirui's: the house on the coast stays the picture and Duh the presence; no black page, no signature, and doors labelled plainly (his are too hidden).
19. **A key for each door.** His arrow keys open the two games. Give our doors keys and show them. Why: the page feels like a game's title screen without a menu. Sirui's: keys set in the look's type.

Swap test for every one: if Thiago Costa's name could go on the result and nothing would look wrong, it was taken, not learned. The guard is always the same: our house, our looks, our numbers, our music, Duh, and light pages as well as dark.

---

## 6. What we do with it

| Idea (section 5)                                                                                     | Goes to                                             |
| ---------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| 1 to 5, the book's spreads, live figures, the loading score, large numbers, a narrated chapter       | The portfolio book, N5 in `docs/todo.md`            |
| 6 and 7, the rail of ticks and the sound pill                                                        | Reading pages and the book's rail, N1 and N5        |
| 8 and 9, the strip map and the view wedge                                                            | "Find your way", W8                                 |
| 10 to 12, interface sound that follows the harmony, an arc over a visit, sound that is asked for     | The music and sound work per look                   |
| 13 to 15, the look's first stroke as the loading screen, notes timed to the load, first things first | Loading per look, N17                               |
| 16 and 17, the page becoming the place, a steady high camera                                         | The 3D home's moves between rooms                   |
| 18 and 19, fewer things and two clear doors with keys                                                | The home page's first screen, after the book exists |

His three figure widths (670, 850 and 1310 px for text, wide and full) are a check on our own reading pages (N1), which define a text measure, `reading-wide` and `reading-full`.

Not reached: the sound itself (a headless browser records none, so the sound design is read from file names, the audio-start log and his essays), the end of Fragments, a real phone, a slow connection and WebKit.
