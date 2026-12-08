# Reading pages that use the screen, and a chapter rail (December 8, 2026)

**What was being decided.** On a wide screen a post's text sat in a narrow column of small type with empty margins either side, the "On this page" outline sat in the left margin beside the second paragraph, wide figures and tables started left of the text and ended right of it, and the post's body had a scroll bar of its own. Sirui, December 7, about 11:20 PM, with six screenshots: "I found a lot of like the blog post content is a bit too cramped. Like there is clearly space on left and right where we can make the scene a bit wider." "I feel like both the project page can be a bit wider and also the blog page now is a bit too narrow." "the sidebar thing is like clearly not in a nicely laid out place. So I guess be more generous using the left and right space, both when you click the blog page or project page, and also when you click into each individual little project page and the blog page." And for the outline: "You can easily have on the right kind of a pause thing like we have in the I will show you example, kind of like the side navigation thing, where when you hover, you can kind of see the different chapters of our portfolio."

**The pictures.** A long post at 1440 by day, before and after:

![The column at 1440, before and after](column-1440-before-after.webp)

The chapter rail: in the margin at 1440 at rest, under the pointer and by keyboard; without a margin at 768 at rest, while the reader scrolls on, and open:

![The chapter rail's states](chapter-rail-states.webp)

The widths measured at each viewport (the long post, noon, top of page), with the numbers in [widths.csv](widths.csv):

![Column, wide track and type size by viewport](widths.webp)

`section-reading-aid.js` in this folder is the outline the rail replaced, kept for the record.

**What was learned and chosen.**

- Wider is not longer lines. The width comes from larger type on larger screens (17 px on a phone, 19 px at 1440, 20 px from 1920), with the measure held at 32 type sizes: about 69 characters a line in Inter, none past 75 on any of 33 pages. The column went from 536 px at every desktop width to 597 px at 1280, 608 px at 1440 and 640 px from 1920. The brief guessed 700 to 760 px, but at 20 px Inter that is 75 to 82 characters, so the character limit won (a model's choice, recorded here; the study of Thiago Costa's site measured his column at 670 px in a narrower face).
- One alignment rule: every block is centred on the text column. Figures, tables, code and rows of cards take `reading-wide` (1.35 times the column), a big diagram `reading-full` (the page's wide track, 75rem less the rail's gutter), and text inside a wide block still keeps to the column. The title, date, tags and first paragraph share the column's left edge.
- The post's own scroll bar came from `assets/js/no_defer.js`, which turned a Markdown table's parent, the whole post body, into a scroll box to hold a wide table. Each table now gets its own wrapper.
- The rail is dashes in the right margin, the current one longer and darker; titles open beside them under the pointer or keyboard focus and stop short of the wide track. Without a margin it is a pill at the bottom left that opens upward. A pill over prose always covers some line, so it steps away while the reader scrolls down and comes back on the way up, on focus, when open and at the end of the page. Both forms wait for the first section, so neither sits beside a project's hero.
- The index pages (blog, projects) fill `--page-wide`; their cards were another builder's work.

Branch `work/reading-pages-20261208` (commits from `ab8220709`). Full-size originals: `C:/dev/site-takeover-worktrees/tools/out/reading-pages/` (before in `before/`, after in `after2/`, the rail in `rail-final/`, audits in `audit-before/` and `audit-after/`, the scripts beside them).
