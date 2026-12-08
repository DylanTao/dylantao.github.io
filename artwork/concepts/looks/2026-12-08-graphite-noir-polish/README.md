# Graphite noir, polished in two rounds (December 7 and 8, 2026)

## What was being decided

Sirui on Graphite noir: "a bit too busy and jarring … right now it's a bit too messy", and that it would be "better place a different level of gray to still be able to highlight the page elements well". The site is to be calm and beautiful, never eerie.

- **Round one:** a scale of greys in which each step has one job, one kind of mark per job, and one solid key per screen.
- **Round two:** at night the 3D picture was a pale sheet with a blurred halo, the brightest thing on the screen, so it was redrawn as chalk on the page's black paper. Round two also gave the panel an edge, kept the chosen hatch out from behind words, and filmed the loading hand-off.

## The pictures

- `round1-before-after-night.webp`: home in 3D and the open panel at night, before (left) and after round one (right).
- `round2-card-before-after-noon-dusk-night.webp`: the 3D card at noon, at dusk (4:58 pm) and at night (11:28 pm), before (left) and after round two (right).
- `round2-card-dawn-noon-dusk-night.webp`: the card through the day after round two. It is graphite on white paper while the page is white, and chalk on black paper once the page turns to Evening.
- `round2-loading-hand-off-night.webp`: the loading drawing hands off to the night picture, frames taken about 0.3 to 0.8 s apart. The pen's white line on black becomes chalk on the same black.
- `round2-pressed-words-on-bare-patch.webp`: the full-screen menu at night with the Rooms map open, before (left) and after (right). Before, the pressed Orbit view and the current room sat on hatching or on a fill made for paper-coloured letters. After, the hatch fills only the padding and the words stand on a bare patch.

## What was learned and chosen

The model's own reading is marked _(reading)_.

**The night sheet follows the page, not the sun.** The 3D sheet's paper is always the page's paper:

- When the page turns to Evening, the drawing turns from graphite on white to chalk on black over 1.6 s, or at once with reduced motion. At dawn it turns back when the page turns to Morning.
- The picture's faded edge always falls into the same paper, so no halo is possible.
- Following the sun instead would have made the card disagree with the page around it for the half hour between sunset and the page's Evening, or between the page's Morning and sunrise.

**By night, light is what gets drawn.**

- Lamps, lit windows, the fire and the moon on the water take the chalk. It is hatched, then cross-hatched toward the light, and rubbed in only at the light's heart.
- Everywhere else is bare black paper with faint chalk contours (0.24), close to the coast at the foot of the page (`assets/js/footer-coast/graphite.mjs`, 0.2 plus a second pass).
- _(reading)_ The night picture is now quieter than the loading drawing. The rooms read by contour, and the eye goes to the desk lamp. That is the calm Sirui asked for, but the bookshelves are thinner than in the pen drawing.

**Chosen controls.** The hatch never sits behind letters; a chosen control's words take the heading grey on a bare patch of the ground the control sits on (`--look-chosen-ground`).

- Measured as the 5th percentile of what lies behind the letters: Orbit view at night went from 4.16:1 to 13.45:1, and the Kitchen cell at noon from 3.22:1 to 17.96:1.
- Because the hatch no longer meets words, it could be darker (0.42 by day, 0.4 by night).

**Panel.** A new step, `--graphite-float` (#262626 by night, white by day), lets the panel float one step above the cards it opens over.

**Cards at 390 px.** No control overflows the 3D card at 390 or 360 px since the Rooms map reorganised the card's controls (c08e40e07). The card's Full screen stays outlined, so the page keeps one solid key.

## Where it is

- **Branches:** `work/graphite-polish-20261207` (round one, merged as e88447195) and `work/graphite-round2-20261208` (round two).
- **Originals and the scripts that made them:**
  - `C:/dev/site-takeover-worktrees/tools/out/graphite-polish/`
  - `C:/dev/site-takeover-worktrees/tools/out/graphite-round2/`, including:
    - `capture3d.cjs`: card and full screen at an hour
    - `film.cjs`: the loading hand-off
    - `pressed.cjs`: contrast behind the words of chosen controls
    - `overflow.cjs`: controls outside the card
    - `coast.cjs`: the foot-of-page coast
