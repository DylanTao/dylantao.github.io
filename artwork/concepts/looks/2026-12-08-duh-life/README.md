# Duh's own life: pieces it plays, music, learning, and a temperament per look (December 8, 2026)

**What was being decided.** Sirui, about 12:35 AM on December 8: "So it just serendipitously do some of these random things where you pre-program some cool activities for it. And then when I start playing music, it will kind of drop what it does". About 12:05 AM: "If I keep throwing it to the side, it will know not to bother me." And, looking at the black and white look: the look should change "the behavior and the shape", "a bit more moody and emo". How should Duh fill a quiet visit without getting in the reader's way, and how far should a look change how it behaves?

**The pictures.**

Street dance, one of five rare pieces (with ballet, a workout, climbing and cooking), on the studio floor and on a real page, by day and at night:

![Street dance, ten frames at even intervals](street-dance.webp)

Music: a beat of surprise, the instrument the piece is played on, the pulse, then put away with a bow. Graphite noir sways seated at half time; reduced motion holds one still pose with the instrument:

![Music, five cases](music.webp)

One Duh, two temperaments: Photoreal and Graphite noir at rest and in the same ballet:

![Photoreal and Graphite noir side by side](temperament.webp)

On a phone (390 wide), where Duh comes to rest on main (before) and on this branch (after). It keeps a thumb's width from controls and a berth from every line of text, counts the page's headline as one block (so the space after "judgment." is no seat), may sit on a rule as on a shelf but never with a rule through it, and when nothing on the screen is clear it takes a small corner perch at the bottom right, inside the safe-area insets and at least 12 px inside the viewport (it steps above a pinned control there, or takes the other corner), drawn smaller and taking no walks from it. The after picture predates the corner perch:

![Phone rest, before and after](phone-rest.webp)

**What was learned and chosen.** (The model's own reading.) The pieces are data, played by one player at the piece's tempo; one state machine with one timing table (`assets/js/companion/duh-life.mjs`) decides when anything starts, and nothing starts within 3 s of the visitor scrolling, typing, pointing or throwing. A piece is rare (the first after 45 s, never before 20 s of quiet, then one every one to two minutes) and differs each time in a visit. Two throws to the same side teach it to keep to that side, remembered between visits; picking it up and setting it down invites it back. A look carries a temperament, not only a colour: Graphite noir is slower (0.72), quieter, drops the workout and the street dance for a long look at nothing, walks with its hands behind it, glances instead of waving, and sways seated to music. On a phone the home's first screen is all headline, text and buttons, so Duh takes the small corner perch rather than sit on the headline (an earlier round hid it there; the corner seat replaced hiding everywhere); a spot a visitor puts it in by hand still holds until the page scrolls. Every piece plays by name on the hidden `/duh/studio/` page.

Branch `work/duh-life-20261208`. Full-size sheets, frames and the scripts that made them (`film.cjs`, `phone.cjs`, `hero.cjs`, `idle.cjs`, `perf.cjs`, `sheet.py`, `stack.py`): `C:/dev/site-takeover-worktrees/tools/out/duh-life/`.
