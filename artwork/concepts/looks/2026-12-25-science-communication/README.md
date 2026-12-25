# Three clicks and a missing handle

On December 25, 2026, Sirui asked for another pass on “blog post writing”. In the [science communication essay](../../../../_posts/2026-05-20-science-communication-is-kindness.md), the first phone screen used to introduce the subject three times before a reader could try it. The revised opening asks who’s listening. Pick the designer and compare three handles. Pick the developers and all that remains is the record of three clicks.

| Earlier opening                                                                       | The designer                                                           | The developers                                                                  |
| ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| ![The earlier essay begins with a description and a broad question.](before-390.webp) | ![A designer compares the three mug drawings.](designer-390-noon.webp) | ![The developers see three Generate events in a row.](developers-390-noon.webp) |

The mugs are an original teaching example. The question about interpreting activity comes from [_What Happened and Why?_](../../../../_projects/what-happened-and-why.md), a CHI 2026 workshop position paper by Sirui Tao, William P. McCarthy and Steven P. Dow. The essay names the proposed method after the reader has met the problem. Its five section links and nine existing sources are unchanged.

## Checks on the local site

On `work/blog-1225`, Jekyll rendered the article with the `/al-folio` prefix. Playwright used that article with its project link adjusted for localhost and the compiled post stylesheet on the existing page. The earlier and revised phone views are 390 × 1000. The separate [print view](print-390-noon.webp) gives each audience its own opening.

- Chromium at 390, 768, 1280 and 1440 px, noon and evening. Selecting the other audience moved the next paragraph by less than 1 px. Both labels were 44 px high and the pages had no horizontal overflow.
- The arrow keys selected the next audience. Touch worked in WebKit at 390 px. At 320 px in Chromium the switch also worked with JavaScript disabled.
- The reading estimate changed from six to four minutes. The new CSS added 549 bytes to a compressed copy of the post stylesheet. The drawings use inline SVG and the choice uses native radio buttons. No script or image request was added.

This checks whether a visitor can compare the explanations. Whether the example helps a student rewrite a first slide is still a question for a reader.

The audience switch also passed the integrated check at all four widths. See `73c5e88b8`. The full-size checks and earlier drafts are in `C:/dev/site-takeover-worktrees/tools/out/design-journal/science-communication-1225/` on the Windows laptop.
