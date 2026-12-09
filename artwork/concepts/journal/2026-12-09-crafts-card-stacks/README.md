# The crafts page's card stacks read as stacks (December 8 to 9, 2026)

**What was being decided.** Sirui, on December 8 at about 9:15 pm, looking at the crafts page in dark mode at desktop width: "I can barely see there's a secondary card underneath it, and there's no way I can tell there's a stack of card when I click it." Of the Desk level, where the Graphics Lab lay beside The House in the Cliff: "there's like big space kind of um, like on the right side of the graphics lab, but then like the stack of card is not properly displayed to best leverage the empty space." The director added that the open Desk card left a tall empty gap under its picture. The question was how a deck shows that it holds cards before anyone presses it, and how opening it shows the cards coming out of it.

**The pictures.** The Desk level at 1440 in dark, before and after:

![The Desk level at rest, before and after](1-stack-at-rest.webp)

The Desk card open, before and after:

![The Desk card open, before and after](2-desk-card-open.webp)

Opening the Graphics Lab, frames at a tenth of speed, before (top row) and after (bottom row):

![Opening the Graphics Lab, before and after](3-opening-the-lab.webp)

The resting stack in the seven looks, light beside dark:

![The stack in seven looks](4-seven-looks.webp)

The top deck at rest on a phone (390 px), before and after:

![The top deck on a phone, before and after](5-phone.webp)

**What was learned and chosen.**

- A closed deck shows two offset edges under its card, drawn in each look's own line (a hairline; Graphite noir's ruled pencil line; Screen print's ink border), and its layers button carries the count its label gives: 29 for the Graphics Lab's 29 experiments, 11 for the top deck. Screen readers hear the count and the expanded state from the deck's button, and the announcement after opening uses the same count; the edges, the badge and the hand are hidden from them.
- Where a deck's row leaves columns free (the Graphics Lab beside the House from 992 px wide, the closed top deck from 768), the stack spreads into the free column as a hand: its first five cards, each with its picture and name, stepping down to fill the column. Pressing the hand opens the deck; the deck's own button stays the one keyboards and screen readers use. A phone has no free column, so there the stack is its edges and its count.
- Opening deals the level out of the stack. The cards wait in a pile where the deck lay, the first on top, and leave one after another, 45 ms apart and all within 420 ms, settling on the playful spring; the cards the hand showed leave from their places in the hand. Closing gathers them back the other way round, and each card of the hand reappears as its own card arrives. With reduced motion the level changes at once.
- An open card lays its parts on one grid: the picture on the left, the title, names, facts, words and main action beside it, the story across the card below both. The open Desk card no longer leaves about 190 px empty under its picture (556 px tall before, 459 px after, at 1440). The Graphics Lab's mosaic is tall, so its story stays beside the picture and its main action goes under the picture. An opened preview of an ordinary card uses the same grid.
- Without script every level was already nested under its deck, but each deck's card stretched over the whole level it held: the Desk card was 6,490 px tall and empty. Each card now keeps its own height and heads its level as a banner, picture beside words.
- Found on the way: cards that skip rendering off screen (`content-visibility: auto`) stand in at a guessed 560 px, so the first deal sent cards to wrong places; the first twelve cards dealt are now drawn in full while the level opens, and the rest fade in after them. Chromium resolved negative grid lines inside a subgrid as if it had no columns, which put the first build's hand on the wrong side of its card; positive lines fixed it. PurgeCSS drops an `:is()` that holds only pseudo-classes, and the repository's test caught one.
- The builder's own reading: the edges and the count read as a stack at a glance in all seven looks, and the hand fills the hole Sirui pointed at with what is actually in the deck. The deal is the clearest part of the change.

**Not done.** While a level opens, the cards beside the opened deck still fold toward the trail at the same moment the deal starts, which is busy for about a tenth of a second. On a phone the opened banner fills the screen, so the deal happens below the fold; the visitor sees the banner form and the trail appear. Closing the Graphics Lab gathers its experiments into a stack that is mostly below the fold at 1440 x 1200.

The change is `b4e87f611` on branch `work/card-stacks-20261209`, rebased onto main at `a24a0b5b7`. Full-size originals, the sheet for the director (`sheet.jpg`), the capture and check scripts (`stills.cjs`, `motion.cjs`, `checks.cjs`, `nojs-compare.cjs`, `sheet.py`, `journal.py`) and every iteration: `C:/dev/site-takeover-worktrees/tools/out/card-stacks/`. The brief: `C:/dev/site-takeover-worktrees/tools/notes/crafts-card-stacks-brief-20261209.md`.
