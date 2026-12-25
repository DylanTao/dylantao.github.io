# Where the project story goes

Closing a project brings the title and links back into the space the story occupied. The [October dissolve](prose-dissolve.mjs) copied the paragraphs, measured their styles, then dropped the copy whenever that space was occupied. The one-grid layout left it nowhere to draw.

On the closed card, the plus already has a strip of its own. Each row of the story now leaves one short stroke there. They retreat into the button together in 240 ms. The first straight version looked like an exclamation mark. A shorter curve made the mark quieter.

| Closed card                                        | First stroke                                           | Shorter curve                                                 |
| -------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------- |
| ![The original card after closing](closed-390.png) | ![Two straight strokes below the control](ink-390.png) | ![Two short curved strokes in the same space](stroke-390.png) |

These are the 390 px Chromium views of _Not A Good Driver_ on Crafts. The two strokes are held at 66 ms while the layout settles for comparison. The animation itself uses a single transform and opacity change on an inert element. No text is copied.

The same close was checked at 1440 × 1000 and 390 × 1000 at noon, and 1280 × 800 and 768 × 1024 in the evening. The stroke’s bounds cleared the heading, paragraphs, links and image. Reopening interrupted the mark. Pause motion and reduced motion left the button clear. Full captures from branch `work/sound-1225` are in `C:/dev/site-takeover-worktrees/tools/out/design-journal/card-ink-1225/` on the PC.
