# Find your way: the Rooms menu as a map of the house (December 7 to 8, 2026)

**What was being decided.** Sirui, in his walkthrough of December 6, beside screenshots of the Rooms menu and the Back, Walk and Jump buttons: "nvaition manual can be imrpoved. silarly for other button." The menu was two columns of nineteen names in no order a visitor could use, and the full-screen bar was four kinds of button. The question was what a visitor needs in order to choose a place in a house they have never seen.

**The pictures.** The map, drawn from the house's own data and seen from the sea:

![The map of the house](the-map.webp)

Old beside new, in the card and in full screen at 1440 and 1920, by day and at night:

![Old beside new, card and full screen](old-beside-new-card-and-full-screen.webp)

Old beside new on a phone (390 x 844, touch):

![Old beside new on a phone](old-beside-new-phone.webp)

The sheet in six looks at noon and at 5:10 pm:

![The sheet in six looks](six-looks.webp)

**What was learned and chosen.**

- A place is easier to choose from a picture of where it is than from its name. The menu is a small elevation of the house seen from the sea, nineteen cells on four levels (clifftop, upper level, living level, by the sea). `bin/build_home_map.mjs` draws it from the manifest and the bounds of each room's model, with a hand finish in `bin/home-map-finish.json`, so it changes when the house does and a test fails when it has not been redrawn.
- Each cell is a real button. The place on view is filled, Sirui is a dot in the room he is in, and the caption says what he is doing there. Arrow keys move to the neighbouring cell as the house is laid out. A pointer choice closes the sheet; a keyboard choice keeps it open so the next key still means something.
- Below 35rem of width the map is only a locator above grouped lists with 44 px rows, because a 20 px cell is not a touch target.
- One sheet holds the three things a visitor does here: go somewhere, change how they move, change how the house is drawn. "Drawn as" is the page's own Style slider folded to one line.
- The full-screen bar is one family of glass buttons with Walk as the only filled one, and key caps show only to a hovering mouse.
- The director's reading of the pictures: the sheet is calmer than the list it replaces and the levels read at a glance; in the card it still reaches left over the page's text, and the stair between the clifftop and the arrival hall is hard to see on the map.

**Not done.** The strip-map idea from the study of Thiago Costa's site (places on one path with a name and one word each, the visitor as an orange dot, the view as a wedge) is still to try. The current place and Sirui's room are not yet marked in the phone's lists. Nothing reports a change of look made from inside the sheet to analytics yet.

Merged on December 8 from `work/menu-map-20261207` (13 commits, `f99a5c50f` to `462ffa475`). Full-size originals, the keyboard walk (`keys.txt`) and every bar state (`bar.png`): `C:/dev/site-takeover-worktrees/tools/out/menu-map/`. The brief: `C:/dev/site-takeover-worktrees/tools/notes/menu-map-brief-20261207.md`.
