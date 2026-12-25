# One press under the sun

December 24, 2026 · Shared motion

## The question

Should the sun icon move when its background answers a press? It took a check at a tenth of the speed to see what the two layers did together.

## The views

| Before                                                | After                                                      |
| ----------------------------------------------------- | ---------------------------------------------------------- |
| ![The sun and its highlight both shrink.](before.png) | ![The highlight contracts around a steady sun.](after.png) |

Both are Chromium crops of the style control on Publications while the mouse is down. The captures slow the live transitions. The measurements below use the settled press.

## What I would keep

The whole control shrank to 96% and dipped 1 px. Its highlight shrank again to 90%, leaving a combined 86.4%. The revision moves just the highlight to 96%. In Silkscreen the paper stays square and still. Reduced motion keeps only a 120 ms colour change.

The same check read the next entry's starting style. The rise is now 8 px at the default type size, down from 9.6 px. The text stayed at full opacity in each press sample. After the scroll, the publication lens independently dimmed a row to 42% on the phone. The reveal changes position only. The [timing table](../../../../docs/motion-grammar.md) covers controls, cards, link arrows and scrolling.

## Record

Branch `work/duh-1224` after `38e2abd9b`. Both original crops are here. [The script](measure.cjs) reads the Docker page at `127.0.0.1:8080/publications/`. Run it from the repository root with a capture name, a directory containing the compiled `main.css` and `finishes.css`, and `all`. The 28 cases combine seven looks, both motion preferences and a desktop in daylight or an emulated phone at night. Both use a mouse press. The sheets and raw readings were captured under `C:/dev/site-takeover-worktrees/duh-1224/.jekyll-cache/visual-qa/motion/`.
