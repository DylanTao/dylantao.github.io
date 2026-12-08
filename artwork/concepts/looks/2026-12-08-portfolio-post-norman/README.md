# The portfolio post, told the way Don Norman would (December 8, 2026)

## What was being decided

How to tell and lay out "how to build your own portfolio website" (`/blog/2026/build-your-portfolio-website/`). On December 7 Sirui said of the first version: "both the layout sucks and also the content is really bad and not engaging to read. Think about the great writings Don Norman have is both clear and also great to read." On December 8, after round one: "FEEL Like layout content storytelling, can be bettter here, learn from great don norman". The director's brief for round two is on the PC at `C:/dev/site-takeover-worktrees/tools/notes/post-norman-brief-20261208.md`.

## The pictures

- [first-screen-old-new.webp](first-screen-old-new.webp): the first screen in his window (1750x1290), round one beside round two. Round one: a title, a date and seven tag pills, then a CV card of grey bars. Round two: the title, a sentence that says what the reader gets, one quiet line, and the proof (three real CV entries beside the real project page).
- [steps-old-new.webp](steps-old-new.webp): the steps at 1750. Round one: a stepper whose window began empty, 1,700 px above the step it showed. Round two: each step's picture in the empty left margin beside its heading, the message as a message, and a line that says what you should see.
- [machine.webp](machine.webp): Figure 2, the whole machine, with a username typed in.

## What was learned and chosen (the builder's reading, to be judged)

- Norman's habits, applied (recorded in `WEBSITE_DESIGN_HEURISTICS.md`, Blog Voice): the claim and the proof first; the whole machine before the steps; after every step, what you should see; a 404 told without blame; every picture beside its words with a caption that says what to notice.
- The empty margin is where the comic strip goes. An absolutely placed box keeps its place in the flow as its top, so the picture sits beside its heading with no script and the text column does not move. Below 1280 px it sits above its step.
- Real captures beat wireframes: the three depths are his own pages, captured by `bin/capture_portfolio_post_figures.cjs`.
- Leading 1.62 holds a paragraph together; 1.85 broke it into lines. It came from one rule in `_sass/_research-studio.scss` and is now set once in `_sass/_reading-grid.scss`.
- Margin notes collide with anything that runs into the right margin; a note can hang from a caption instead of the paragraph above a wide figure.
- What left the live site is kept in [code/](code/): round one's post, its radio stepper and wireframe depths figure (`post-portfolio-guide-round-one.scss`), its script with Back and Next, and its test.

## Where it is

Branch `work/post-norman-20261208` (commits `befc6000c`, `9bb2931f8` and after). Full-size captures, the measuring and capture scripts, and the old-beside-new sheet are on the PC in `C:/dev/site-takeover-worktrees/tools/out/post-norman/round2/`; round one's in `.../post-norman/round1/`.

## Round three (the director's six notes, same day)

- Figure 1 runs the full track with both cards the same height. The right card keeps the browser bar and the page's title line, then shows the project's own vector teaser (`_includes/figures/designweaver-teaser.svg`) whole, so "Design Specification, Tag-Based Prompt Box, Image Gallery" reads at a glance at 1750, 1440 and 390. Round two's miniature of the whole page is kept in [round-two-pictures/](round-two-pictures/).
- The four step pictures have more ink and less air: a firmer frame and bar, type at reading size, and one orange mark each (the sent message, the arrow and underline from username to address, the live address, the chair's seat). Step 4's peach block became a chair drawn in the site's line.
- Figure 3's captures are cropped to what each sentence names, taken at twice the pixels, shown one per row beside their sentence, and open whole with the site's medium-zoom on a click, Enter or Space. Round two's full-screen captures are kept in [round-two-pictures/](round-two-pictures/).
- Without JavaScript the post no longer asks for a username: that sentence and the field show together.
- Below 1280px each step reads heading, picture, text. From 1280px the picture still hangs in the margin, level with its heading.
- Five older posts whose descriptions read like labels have `deck: false`. Their words are unchanged.
- The capture scripts and the round-three sheet are on the PC in `C:/dev/site-takeover-worktrees/tools/out/post-norman/round3/`.
